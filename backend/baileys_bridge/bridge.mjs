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
import pkg from "zqbaileys_helper";
const { sendInteractiveMessage } = pkg;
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
const ackErrors = new Map(); // message id -> server error description
const sent = new Set(); // ids of our own messages (their echo is not a reply)
const replies = []; // button taps waiting for the backend (last 200)
let seq = 0;
const BOOT = crypto.randomBytes(8).toString("hex"); // a restarted bridge counts taps from 0 again: the backend resets its cursor
const remember = (map, k, v) => { map.set(k, v); if (map.size > 500) map.delete(map.keys().next().value); };
const mask = (s) => { const d = digits(s); return d ? `••••${d.slice(-4)}` : "unknown"; };
const updateAck = (id, val, errReason = null) => {
  if (!id || typeof val !== "number") return;
  const cur = acks.get(id);
  if (val === -1) {
    remember(acks, id, -1);
    if (errReason) remember(ackErrors, id, String(errReason).slice(0, 200));
  } else if (cur === undefined || (cur !== -1 && val > cur)) {
    remember(acks, id, val);
  }
};

// ============================================================================
// PROCESS-LEVEL LOCK: Prevent multiple Node processes from using the same session
// ============================================================================
const lockPath = path.resolve(process.env.BAILEYS_SESSION_LOCK || path.join(SESSION_DIR, "..", "baileys-process.lock"));

function acquireSessionLock() {
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  const pid = process.pid;

  try {
    const fd = fs.openSync(lockPath, "wx");
    fs.writeFileSync(fd, String(pid));
    fs.closeSync(fd);
    console.log("[BAILEYS] Session lock acquired: PID", pid);
  } catch (error) {
    if (error.code !== "EEXIST") {
      throw error;
    }

    const existingPid = Number(fs.readFileSync(lockPath, "utf8").trim());
    let processAlive = false;

    if (Number.isInteger(existingPid) && existingPid > 0) {
      try {
        process.kill(existingPid, 0);
        processAlive = true;
      } catch (checkError) {
        processAlive = checkError.code === "EPERM";
      }
    }

    if (processAlive) {
      throw new Error(`Another Baileys process is using this session: PID ${existingPid}`);
    }

    // Remove only a confirmed stale lock
    console.log("[BAILEYS] Removing stale lock from PID", existingPid);
    fs.unlinkSync(lockPath);
    acquireSessionLock();
  }
}

function releaseSessionLock() {
  try {
    const existingPid = Number(fs.readFileSync(lockPath, "utf8").trim());
    if (existingPid === process.pid) {
      fs.unlinkSync(lockPath);
      console.log("[BAILEYS] Session lock released");
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("[BAILEYS] Lock release error:", error.message);
    }
  }
}

// ============================================================================

let B = null; // the Baileys module
let sock = null;
let stopping = false;
let startPromise = null;
let reconnectTimer = null;
let reconnectAttempts = 0;
const MAX_BACKOFF_MS = 60_000;
const meNumber = () => (sock && sock.user && sock.user.id ? digits(sock.user.id.split("@")[0].split(":")[0]) : null);

process.on("unhandledRejection", (reason) => {
  const msg = String((reason && reason.message) || reason || "");
  console.error("[BAILEYS] Unhandled rejection:", msg.slice(0, 300));
});

function scheduleReconnect(reasonLabel) {
  if (stopping) return;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  const delay = Math.min(MAX_BACKOFF_MS, 3000 * (2 ** Math.min(reconnectAttempts, 5)));
  reconnectAttempts += 1;
  console.log(`[BAILEYS] Scheduling reconnect #${reconnectAttempts} in ${Math.round(delay / 1000)}s (${reasonLabel})`);
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (stopping) return;
    try {
      await start();
    } catch (error) {
      console.error("[BAILEYS] Reconnect failed:", error.message);
      set("disconnected", { qr: null, error: String(error.message || error).slice(0, 200) });
      scheduleReconnect("retry failed");
    }
  }, delay);
  if (typeof reconnectTimer.unref === "function") reconnectTimer.unref();
}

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
  // ========================================================================
  // SINGLETON: Prevent multiple concurrent startups
  // ========================================================================
  if (stopping) {
    throw new Error("[BAILEYS] Service is stopping - cannot start");
  }

  if (sock && sock.ws && sock.ws.isOpen) {
    console.log("[BAILEYS] Socket already open, returning existing connection");
    return sock;
  }

  if (startPromise) {
    console.log("[BAILEYS] Startup already in progress, waiting for existing promise");
    return startPromise;
  }

  startPromise = (async () => {
    try {
      if (!B) return null;

      fs.mkdirSync(SESSION_DIR, { recursive: true, mode: 0o700 });
      const { state, saveCreds } = await B.useMultiFileAuthState(SESSION_DIR);
      if (state.creds && state.creds.registered) {
        console.log("[BAILEYS] Restoring existing persisted WhatsApp session credentials");
      }
      const { version } = await (B.fetchLatestBaileysVersion ? B.fetchLatestBaileysVersion().catch(() => ({})) : {});
      let logger;
      try { logger = (await import("pino")).default({ level: "silent" }); } catch { logger = undefined; }
      const makeWASocket = B.default || B.makeWASocket;

      if (sock) {
        const prev = sock;
        sock = null;
        try { if (prev.ev && prev.ev.removeAllListeners) prev.ev.removeAllListeners(); } catch { /* ignore */ }
        try { if (prev.end) prev.end(undefined); } catch { /* ignore */ }
      }

      sock = makeWASocket({
        auth: state,
        version,
        logger,
        browser: B.Browsers ? B.Browsers.windows("Smart Home Security buttons") : undefined,
        markOnlineOnConnect: false,
        syncFullHistory: false,
        keepAliveIntervalMs: 25_000,
        connectTimeoutMs: 60_000,
        retryRequestDelayMs: 2_000,
      });

      const current = sock;
      set("starting", { qr: null, me: null });
      sock.ev.on("creds.update", saveCreds);

      sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
        if (sock !== current) return;
        if (qr) {
          if (state.creds && state.creds.registered) {
            console.log("[BAILEYS] QR event received while registered=true (session requires re-linking)");
          }
          let url = null;
          try {
            const QR = await import("qrcode");
            url = await QR.toDataURL(qr, { margin: 1, width: 320 });
            if (QR_FILE) await QR.toFile(QR_FILE, qr, { width: 320 }).catch(() => {});
          } catch { /* qrcode missing */ }
          set("qr", { qr: url });
        }

        if (connection === "open") {
          console.log("[BAILEYS] Connection established");
          reconnectAttempts = 0;
          set("ready", { qr: null, me: meNumber() });
          if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
          }
        }

        if (connection === "close") {
          const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output && lastDisconnect.error.output.statusCode;
          const loggedOut = B.DisconnectReason && code === B.DisconnectReason.loggedOut;
          const replaced = (B.DisconnectReason && code === B.DisconnectReason.connectionReplaced) || code === 440;
          const restartRequired = B.DisconnectReason && code === B.DisconnectReason.restartRequired;

          console.error("[BAILEYS] Connection closed, status code:", code);
          const closeMsg = loggedOut
            ? "WhatsApp unlinked this device (401). Disconnect and scan a new QR code to re-link."
            : replaced
              ? "Connection replaced by another client (440). Reconnect when no other session is active."
              : `WhatsApp closed the connection (${code ?? "network/timeout"})`;
          set("disconnected", { qr: null, error: closeMsg });

          // Clear current socket handle and detach listeners without deleting stored credentials
          if (sock === current) {
            sock = null;
            try { if (current.ev && current.ev.removeAllListeners) current.ev.removeAllListeners(); } catch { /* ignore */ }
          }

          if (replaced) {
            console.error("[BAILEYS] CONNECTION REPLACED (440). Stopping auto-reconnect to avoid fighting another client.");
            return;
          }

          if (loggedOut || stopping) {
            return;
          }

          if (restartRequired) {
            reconnectAttempts = 0;
          }
          scheduleReconnect(`close code=${code ?? "unknown"}`);
        }
      });

      sock.ev.on("messages.update", (updates) => {
        for (const u of updates || []) {
          if (u.key && u.key.id && u.update && typeof u.update.status === "number") {
            const mapped = u.update.status - 1;
            const params = Array.isArray(u.update.messageStubParameters) ? u.update.messageStubParameters.filter(Boolean) : [];
            const reason = u.update.status === 0
              ? (params.length ? `WhatsApp server rejected message (${params.join(", ")})` : "WhatsApp server rejected message")
              : null;
            updateAck(u.key.id, mapped, reason);
            if (mapped === -1) {
              console.error(`[BAILEYS-ACK] FAILED id=${u.key.id} ${reason || ""}`);
            }
          }
        }
      });

      if (!FAKE && sock.ws && typeof sock.ws.on === "function") {
        sock.ws.on("CB:ack,class:message", (node) => {
          const attrs = (node && node.attrs) || {};
          if (!attrs.id || !sent.has(attrs.id)) return;
          if (attrs.error) {
            const reason = `WhatsApp server rejected message (${attrs.error})`;
            updateAck(attrs.id, -1, reason);
            console.error(`[BAILEYS-ACK] SERVER_ERROR id=${attrs.id} code=${attrs.error}`);
          } else if (!attrs.edit) {
            updateAck(attrs.id, 1);
          }
        });
      }

      sock.ev.on("messages.upsert", async ({ messages = [], type } = {}) => {
        for (const m of messages) {
          try {
            if (!m || !m.key || !m.message || sent.has(m.key.id)) continue;
            const topKeys = Object.keys(m.message || {});
            const reply = parseButtonReply(m.message);
            if (!reply) {
              console.log(`[BAILEYS-IN] upsert=${type || "?"} from_me=${Boolean(m.key.fromMe)} keys=${topKeys.join(",")} parsed=false`);
              continue;
            }
            const me = meNumber();
            const lm = sock.signalRepository && sock.signalRepository.lidMapping;
            const lidToPn = lm && lm.getPNForLID ? (lid) => lm.getPNForLID(lid) : null;
            let sender;
            if (m.key.fromMe) {
              const chat = await senderNumber({ ...m.key, fromMe: false }, me, lidToPn);
              sender = chat && chat === me ? me : null;
            } else {
              sender = await senderNumber(m.key, me, lidToPn);
            }
            replies.push({
              seq: ++seq,
              button_id: reply.buttonId,
              label: reply.text,
              sender,
              from_me: Boolean(m.key.fromMe),
              quoted_id: reply.quotedId,
              kind: reply.kind,
              at: Date.now() / 1000
            });
            if (replies.length > 200) replies.shift();
            console.log(`[BAILEYS-REPLY] seq=${seq} kind=${reply.kind} sender=${mask(sender)} from_me=${Boolean(m.key.fromMe)}`);
          } catch (e) {
            console.log(`[BAILEYS] Reply could not be read (${String(e.message || e).slice(0, 120)})`);
          }
        }
      });

      return sock;
    } catch (error) {
      console.error("[BAILEYS] Startup error:", error.message);
      set("failed", { error: `WhatsApp did not start: ${String(error && error.message || error).slice(0, 200)}` });
      throw error;
    }
  })();

  try {
    return await startPromise;
  } finally {
    startPromise = null;
  }
}

async function send({ to, text, image, buttons, render_mode = "direct" }) {
  const hasButtons = buttons !== undefined && buttons !== null;
  if (hasButtons && (!buttons || typeof buttons !== "object" || Array.isArray(buttons) ||
      typeof buttons.approve !== "string" || buttons.approve.length < 1 || buttons.approve.length > 200 ||
      typeof buttons.deny !== "string" || buttons.deny.length < 1 || buttons.deny.length > 200)) {
    console.error("[BAILEYS-SEND] Invalid buttons structure", buttons);
    return [422, { error: "native buttons require both valid action ids", code: "bad_buttons" }];
  }
  if (st.state !== "ready" || !sock) {
    console.error(`[BAILEYS-SEND] Not ready: state=${st.state}, sock=${!!sock}`);
    return [409, { error: `WhatsApp buttons are not connected (${st.state})`, code: "not_ready" }];
  }
  
  // Verify socket, user, and transport state before attempting send
  try {
    if (!sock.user || !sock.user.id) {
      console.error("[BAILEYS-SEND] Socket user is unavailable - session may be invalid");
      return [409, { error: "WhatsApp buttons session invalid - reconnection required", code: "session_invalid" }];
    }
    if (!FAKE && sock.ws && sock.ws.isOpen === false) {
      console.error("[BAILEYS-SEND] Socket transport is not open");
      return [409, { error: "WhatsApp buttons socket is closed - reconnecting", code: "not_ready" }];
    }
  } catch (error) {
    console.error("[BAILEYS-SEND] Socket check failed:", error.message);
    return [502, { error: "WhatsApp buttons: session check failed", code: "session_check_failed" }];
  }

  const number = digits(to);
  if (number.length < 8 || number.length > 15) {
    console.error(`[BAILEYS-SEND] Invalid number: ${number.length} digits`);
    return [422, { error: "the phone number needs the country code", code: "bad_number" }];
  }

  let jid = `${number}@s.whatsapp.net`;
  const targetMask = mask(number);
  console.log(`[BAILEYS-SEND] Starting send to ${targetMask} | hasButtons=${hasButtons} | hasImage=${!!(image && image.data)}`);

  if (sock.onWhatsApp) {
    const [hit] = (await sock.onWhatsApp(jid)) || [];
    if (!hit || !hit.exists) {
      console.error(`[BAILEYS-SEND] Number not on WhatsApp: ${targetMask}`);
      return [422, { error: `+${number.slice(0, 3)}… is not a WhatsApp number`, code: "not_on_whatsapp" }];
    }
    jid = hit.jid || jid;
  }

  const body = String(text || "").slice(0, 1000);
  const photo = image && image.data ? Buffer.from(image.data, "base64") : null;
  let id;

  try {
    if (hasButtons) {
      console.log(`[BAILEYS-SEND] Preparing native button message | to=${targetMask} | hasPhoto=${!!photo} | text_len=${body.length}`);

      let imageMessage = null;
      if (photo) {
        const uploaded = await B.prepareWAMessageMedia({ image: photo }, { upload: sock.waUploadToServer });
        imageMessage = uploaded && uploaded.imageMessage;
        if (!imageMessage) {
          console.error("[BAILEYS-SEND] Media upload did not return imageMessage");
          return [502, { error: "WhatsApp buttons: failed to upload visitor photo", code: "media_upload_failed" }];
        }
      }

      const content = interactiveContent({
        imageMessage,
        text: body,
        approveId: buttons.approve,
        denyId: buttons.deny,
      });

      let msg;
      if (FAKE) {
        const messageId = B.generateMessageIDV2(sock.user.id);
        msg = B.generateWAMessageFromContent(jid, content, { userJid: sock.user.id, messageId });
        await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: buttonNodes(jid.endsWith("@g.us")) });
      } else if (render_mode === "view_once") {
        const wrapped = {
          viewOnceMessage: {
            message: {
              messageContextInfo: { deviceListMetadataVersion: 2, deviceListMetadata: {} },
              ...content,
            },
          },
        };
        msg = await sendInteractiveMessage(sock, jid, wrapped, { mdPatch: false });
      } else if (render_mode === "md") {
        msg = await sendInteractiveMessage(sock, jid, content, { mdPatch: true });
      } else {
        msg = await sendInteractiveMessage(sock, jid, content, { mdPatch: false });
      }
      id = msg && msg.key && msg.key.id;
      console.log(`[BAILEYS-SEND] Native button message relayed | id_type=${typeof id} | has_id=${Boolean(id)}`);
    } else {
      console.log(`[BAILEYS-SEND] Sending text/media message | to=${targetMask} | text_len=${body.length} | hasImage=${!!photo}`);
      const msg = await sock.sendMessage(jid, photo ? { image: photo, caption: body } : { text: body });
      id = msg && msg.key && msg.key.id;
      console.log(`[BAILEYS-SEND] Message sent | has_id=${Boolean(id)}`);
    }
  } catch (error) {
    const message = String((error && error.message) || error || "");
    console.error(`[BAILEYS-SEND] Send failed | error="${message.slice(0, 200)}"`);
    if (message.includes("detached") || message.includes("destroyed") || message.includes("closed")) {
      return [502, { error: "WhatsApp buttons: session became invalid during send", code: "session_invalid" }];
    }
    throw error;
  }

  if (typeof id !== "string") {
    console.error(`[BAILEYS-SEND] Invalid non-string message ID returned: type=${typeof id}`);
    return [502, { error: "WhatsApp did not return a valid string message id", code: "invalid_id" }];
  }
  const finalId = id.trim();
  if (!finalId || ["true", "false", "undefined", "null", "none"].includes(finalId.toLowerCase())) {
    console.error(`[BAILEYS-SEND] Malformed message ID returned: ${finalId}`);
    return [502, { error: "WhatsApp returned a malformed message id", code: "invalid_id" }];
  }

  sent.add(finalId);
  if (sent.size > 500) sent.delete(sent.values().next().value);
  updateAck(finalId, 0);
  console.log(`[BAILEYS-SEND] ACCEPTED | message_id=${finalId} | to=${targetMask} | hasButtons=${hasButtons}`);
  return [200, { id: finalId, buttons: hasButtons }];
}

async function logout() {
  const prev = sock;
  sock = null;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  try { if (prev && prev.logout) await prev.logout(); } catch { /* already gone */ }
  try { if (prev && prev.end) prev.end(undefined); } catch { /* already gone */ }
  fs.rmSync(SESSION_DIR, { recursive: true, force: true });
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
      return reply(200, {
        acks: Object.fromEntries(ids.filter((i) => acks.has(i)).map((i) => [i, acks.get(i)])),
        errors: Object.fromEntries(ids.filter((i) => ackErrors.has(i)).map((i) => [i, ackErrors.get(i)])),
      });
    }
    if (req.method === "GET" && url.pathname === "/replies") {
      const after = Number(url.searchParams.get("after") || 0);
      return reply(200, { replies: replies.filter((r) => r.seq > after), last: seq, boot: BOOT });
    }
    if (req.method === "POST" && url.pathname === "/send") return reply(...(await send(await readBody(req))));
    if (req.method === "POST" && url.pathname === "/logout") return reply(...(await logout()));
    if (req.method === "POST" && url.pathname === "/shutdown") { reply(200, { ok: true }); setTimeout(stop, 20); return; }
    if (FAKE && req.method === "POST" && url.pathname === "/__fake") return reply(200, await B.control(sock, await readBody(req), { sent, replies }));
    reply(404, { error: "not found" });
  } catch (e) {
    reply(500, { error: String(e && e.message || e).slice(0, 300), code: "bridge_error" });
  }
});

server.listen(PORT, "127.0.0.1", async () => {
  console.log(`[BAILEYS] Listening on 127.0.0.1:${PORT}${FAKE ? " (TEST DOUBLE, not WhatsApp)" : ""}`);
  
  // ========================================================================
  // ACQUIRE PROCESS LOCK before initializing WhatsApp
  // ========================================================================
  try {
    acquireSessionLock();
  } catch (error) {
    console.error("[BAILEYS] FATAL:", error.message);
    console.error("[BAILEYS] Another Baileys process is already using this session.");
    console.error("[BAILEYS] Kill the other process or use a different session directory.");
    process.exit(1);
  }

  B = await loadLib();
  if (B) {
    start().catch((e) => {
      set("disconnected", { error: `WhatsApp did not start: ${String(e && e.message || e).slice(0, 200)}` });
      scheduleReconnect("initial start error");
    });
  }
});

const stop = async () => {
  console.log("[BAILEYS] Shutting down...");
  stopping = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  try { if (sock && sock.end) sock.end(undefined); } catch { /* exiting */ }
  releaseSessionLock();
  process.exit(0);
};

process.on("SIGTERM", stop);
process.on("SIGINT", stop);
