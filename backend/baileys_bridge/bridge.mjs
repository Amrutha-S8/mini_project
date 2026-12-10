/**
 * Smart Home Security - WhatsApp APPROVE / DENY buttons bridge (Baileys, UNOFFICIAL).
 *
 * A SEPARATE linked device (its own session in SESSION_DIR, never the whatsapp-web.js session). It sends the visitor
 * alert as ONE message: the photo, the text and two quick-reply buttons, and it collects button taps. It decides
 * nothing: each tap (button id = the backend's signed approval token, the sender's number) is handed to the backend,
 * which checks the administrator, the signature, the expiry and one-time use, and lets AccessEngine decide.
 * The message parts come from backend/whatsapp_buttons_poc/lib/approval-buttons.js (same code as the proof of concept).
 *
 * WhatsApp does not support buttons sent this way; they can stop showing after any WhatsApp update.
 *
 * Environment: BRIDGE_PORT, BRIDGE_SECRET (24+ characters), SESSION_DIR, QR_FILE (optional PNG path), BRIDGE_FAKE=1.
 * API (JSON, header X-Bridge-Secret, 127.0.0.1 only):
 *   GET  /status          {state, qr, me, error, since}
 *   POST /send            {to, text, image?: {mime, data}, buttons?: {approve, deny}}  -> {id, buttons: bool}
 *   GET  /acks?ids=a,b    {acks: {id: ack}}   ack: 1 sent, 2 delivered, 3 read, -1 error
 *   GET  /replies?after=n {replies: [{seq, button_id, label, sender, from_me, quoted_id, at}], last, boot}
 *   POST /logout
 */
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buttonNodes, digits, interactiveContent, parseButtonReply, senderNumber } from "../whatsapp_buttons_poc/lib/approval-buttons.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.BRIDGE_PORT || 0);
const SECRET = process.env.BRIDGE_SECRET || "";
const SESSION_DIR = process.env.SESSION_DIR || path.join(HERE, ".session");
const QR_FILE = process.env.QR_FILE || "";
const FAKE = process.env.BRIDGE_FAKE === "1";
if (!PORT || SECRET.length < 24) {
  console.error("baileys-bridge: BRIDGE_PORT and BRIDGE_SECRET (24+ characters) are required");
  process.exit(2);
}

const st = { state: "starting", qr: null, me: null, error: null, since: Date.now() / 1000 };
const set = (state, extra = {}) => {
  Object.assign(st, { state, since: Date.now() / 1000, error: null }, extra);
  console.log(`baileys-bridge: ${state}${st.error ? `: ${st.error}` : ""}`);
};
const acks = new Map(); // message id -> ack
const sent = new Set(); // ids of our own messages (their echo is not a reply)
const replies = []; // button taps waiting for the backend (last 200)
let seq = 0;
const BOOT = crypto.randomBytes(8).toString("hex"); // a restarted bridge counts taps from 0 again: the backend resets its cursor
const remember = (map, k, v) => { map.set(k, v); if (map.size > 500) map.delete(map.keys().next().value); };

let B = null; // the Baileys module
let sock = null;
let stopping = false;
const meNumber = () => (sock && sock.user && sock.user.id ? digits(sock.user.id.split("@")[0].split(":")[0]) : null);

async function loadLib() {
  if (FAKE) return (await import("./fake-baileys.mjs")).default;
  try {
    return await import("baileys");
  } catch {
    set("failed", { error: "Baileys is not installed: run  npm install  in backend/baileys_bridge" });
    return null;
  }
}

async function start() {
  if (!B) return;
  fs.mkdirSync(SESSION_DIR, { recursive: true, mode: 0o700 });
  const { state, saveCreds } = await B.useMultiFileAuthState(SESSION_DIR);
  const { version } = await (B.fetchLatestBaileysVersion ? B.fetchLatestBaileysVersion().catch(() => ({})) : {});
  let logger;
  try { logger = (await import("pino")).default({ level: "silent" }); } catch { logger = undefined; }
  const makeWASocket = B.default || B.makeWASocket;
  sock = makeWASocket({ auth: state, version, logger, browser: B.Browsers ? B.Browsers.windows("Smart Home Security buttons") : undefined,
                        markOnlineOnConnect: false, syncFullHistory: false });
  set("starting", { qr: null, me: null });
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      let url = null;
      try {
        const QR = await import("qrcode");
        url = await QR.toDataURL(qr, { margin: 1, width: 320 });
        if (QR_FILE) await QR.toFile(QR_FILE, qr, { width: 320 }).catch(() => {});
      } catch { /* qrcode missing */ }
      set("qr", { qr: url });
    }
    if (connection === "open") set("ready", { qr: null, me: meNumber() });
    if (connection === "close") {
      const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output && lastDisconnect.error.output.statusCode;
      const loggedOut = B.DisconnectReason && code === B.DisconnectReason.loggedOut;
      set("disconnected", { qr: null, error: `WhatsApp closed the connection (${code ?? "unknown"})` });
      // fail closed: nothing is decided while disconnected; waiting requests expire as usual
      if (!loggedOut && !stopping) setTimeout(() => { if (!stopping) start().catch((e) => set("failed", { error: String(e.message || e).slice(0, 200) })); }, 5000);
    }
  });
  sock.ev.on("messages.update", (updates) => {
    for (const u of updates || []) if (u.key && u.key.id && u.update && typeof u.update.status === "number") remember(acks, u.key.id, u.update.status - 1);
  });
  sock.ev.on("messages.upsert", async ({ messages = [] } = {}) => {
    for (const m of messages) {
      try {
        if (!m || !m.key || !m.message || sent.has(m.key.id)) continue;
        const reply = parseButtonReply(m.message);
        if (!reply) continue;
        const me = meNumber();
        const lm = sock.signalRepository && sock.signalRepository.lidMapping;
        const lidToPn = lm && lm.getPNForLID ? (lid) => lm.getPNForLID(lid) : null;
        let sender;
        if (m.key.fromMe) {
          // tapped on this account's own phone: counts only inside the "Message yourself" chat
          const chat = await senderNumber({ ...m.key, fromMe: false }, me, lidToPn);
          sender = chat && chat === me ? me : null;
        } else {
          sender = await senderNumber(m.key, me, lidToPn);
        }
        replies.push({ seq: ++seq, button_id: reply.buttonId, label: reply.text, sender, from_me: Boolean(m.key.fromMe),
                       quoted_id: reply.quotedId, kind: reply.kind, at: Date.now() / 1000 });
        if (replies.length > 200) replies.shift();
      } catch (e) {
        console.log(`baileys-bridge: a reply could not be read (${String(e.message || e).slice(0, 120)})`);
      }
    }
  });
}

async function send({ to, text, image, buttons }) {
  if (st.state !== "ready" || !sock) return [409, { error: `WhatsApp buttons are not connected (${st.state})`, code: "not_ready" }];
  const number = digits(to);
  if (number.length < 8 || number.length > 15) return [422, { error: "the phone number needs the country code", code: "bad_number" }];
  let jid = `${number}@s.whatsapp.net`;
  if (sock.onWhatsApp) {
    const [hit] = (await sock.onWhatsApp(jid)) || [];
    if (!hit || !hit.exists) return [422, { error: `+${number.slice(0, 3)}… is not a WhatsApp number`, code: "not_on_whatsapp" }];
    jid = hit.jid || jid;
  }
  const body = String(text || "").slice(0, 1000);
  const photo = image && image.data ? Buffer.from(image.data, "base64") : null;
  let id;
  if (buttons && buttons.approve && buttons.deny) {
    // ONE message: photo header + text + APPROVE / DENY quick replies (the photo is uploaded first; a failed upload fails the send)
    let imageMessage = null;
    if (photo) ({ imageMessage } = await B.prepareWAMessageMedia({ image: photo }, { upload: sock.waUploadToServer }));
    const content = interactiveContent({ imageMessage, text: body, approveId: String(buttons.approve), denyId: String(buttons.deny) });
    const userJid = sock.user.id;
    const msg = B.generateWAMessageFromContent(jid, content, { userJid, messageId: B.generateMessageIDV2(userJid) });
    await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: buttonNodes(jid.endsWith("@g.us")) });
    id = msg.key.id;
  } else {
    const msg = await sock.sendMessage(jid, photo ? { image: photo, caption: body } : { text: body });
    id = msg && msg.key && msg.key.id;
  }
  if (!id) return [502, { error: "WhatsApp did not return a message id", code: "no_id" }];
  sent.add(id);
  if (sent.size > 500) sent.delete(sent.values().next().value);
  remember(acks, id, 0);
  return [200, { id, buttons: Boolean(buttons) }];
}

async function logout() {
  try { if (sock) await sock.logout(); } catch { /* already gone */ }
  fs.rmSync(SESSION_DIR, { recursive: true, force: true });
  sock = null;
  await start();
  return [200, { ok: true }];
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const parts = [];
    req.on("data", (c) => { n += c.length; if (n > 12 * 1024 * 1024) { reject(new Error("too large")); req.destroy(); } else parts.push(c); });
    req.on("end", () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString()) : {}); } catch (e) { reject(e); } });
  });
}

const server = http.createServer(async (req, res) => {
  const reply = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  const given = Buffer.from(String(req.headers["x-bridge-secret"] || ""));
  const want = Buffer.from(SECRET);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return reply(403, { error: "forbidden" });
  const url = new URL(req.url, "http://127.0.0.1");
  try {
    if (req.method === "GET" && url.pathname === "/status") return reply(200, st);
    if (req.method === "GET" && url.pathname === "/acks") {
      const ids = (url.searchParams.get("ids") || "").split(",").filter(Boolean).slice(0, 100);
      return reply(200, { acks: Object.fromEntries(ids.filter((i) => acks.has(i)).map((i) => [i, acks.get(i)])) });
    }
    if (req.method === "GET" && url.pathname === "/replies") {
      const after = Number(url.searchParams.get("after") || 0);
      return reply(200, { replies: replies.filter((r) => r.seq > after), last: seq, boot: BOOT });
    }
    if (req.method === "POST" && url.pathname === "/send") return reply(...(await send(await readBody(req))));
    if (req.method === "POST" && url.pathname === "/logout") return reply(...(await logout()));
    if (FAKE && req.method === "POST" && url.pathname === "/__fake") return reply(200, await B.control(sock, await readBody(req), { sent, replies }));
    reply(404, { error: "not found" });
  } catch (e) {
    reply(500, { error: String(e && e.message || e).slice(0, 300), code: "bridge_error" });
  }
});
server.listen(PORT, "127.0.0.1", async () => {
  console.log(`baileys-bridge: listening on 127.0.0.1:${PORT}${FAKE ? " (TEST DOUBLE, not WhatsApp)" : ""}`);
  B = await loadLib();
  if (B) start().catch((e) => set("failed", { error: `WhatsApp did not start: ${String(e && e.message || e).slice(0, 200)}` }));
});
const stop = async () => { stopping = true; try { if (sock && sock.end) sock.end(undefined); } catch { /* exiting */ } process.exit(0); };
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
