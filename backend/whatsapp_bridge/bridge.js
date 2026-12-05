/**
 * Smart Home Security - WhatsApp bridge (UNOFFICIAL).
 *
 * Runs WhatsApp Web (whatsapp-web.js: a headless Chrome) logged in to YOUR WhatsApp account as a linked device, and
 * offers a tiny HTTP API on 127.0.0.1 to the Python backend only (shared secret header). The backend starts and stops
 * this process; nothing here decides access or opens the door.
 *
 * This is not an official WhatsApp API: WhatsApp may change WhatsApp Web, disconnect linked devices, or restrict
 * numbers that are automated. The login session is stored in SESSION_DIR (backend/data/whatsapp-session) on this
 * computer only.
 *
 * Environment: BRIDGE_PORT, BRIDGE_SECRET (required), SESSION_DIR, CHROME_PATH (optional), BRIDGE_FAKE=1 (test double).
 *
 * API (JSON, header X-Bridge-Secret):
 *   GET  /status               {state, qr, me, error, since}   state: starting | qr | authenticating | ready | disconnected | failed
 *   POST /send                 {to, text, image?: {mime, data, filename}}  -> {id} | 4xx/5xx {error, code}
 *   GET  /acks?ids=a,b         {acks: {id: ack}}   ack: -1 error, 0 pending, 1 sent (server), 2 delivered, 3 read, 4 played
 *   POST /logout               unlink this device (the session is deleted), then a new QR code is shown
 */
"use strict";
const http = require("node:http");
const crypto = require("node:crypto");
const path = require("node:path");

const PORT = Number(process.env.BRIDGE_PORT || 0);
const SECRET = process.env.BRIDGE_SECRET || "";
const SESSION_DIR = process.env.SESSION_DIR || path.join(__dirname, ".wwebjs_auth");
const FAKE = process.env.BRIDGE_FAKE === "1";
if (!PORT || SECRET.length < 24) {
  console.error("bridge: BRIDGE_PORT and BRIDGE_SECRET (24+ characters) are required");
  process.exit(2);
}

const st = { state: "starting", qr: null, me: null, error: null, since: Date.now() / 1000 };
const acks = new Map(); // message id -> ack (kept for the last 500 messages)
const set = (state, extra = {}) => {
  Object.assign(st, { state, since: Date.now() / 1000, error: null }, extra);
  console.log(`bridge: ${state}${st.error ? `: ${st.error}` : ""}`);
};

// without the qrcode package (test double only): a plain picture with the text, so the page still shows something
let toDataUrl = async (text) => "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="#fff"/>` +
  `<text x="160" y="160" font-size="14" text-anchor="middle" fill="#000">${String(text).replace(/[<&>]/g, "").slice(0, 40)}</text></svg>`);
try {
  const QR = require("qrcode");
  toDataUrl = (text) => QR.toDataURL(text, { margin: 1, width: 320 });
} catch {
  if (!FAKE) console.error("bridge: the qrcode package is missing (npm install in backend/whatsapp_bridge)");
}

let lib;
try {
  lib = FAKE ? require("./fake-client") : require("whatsapp-web.js");
} catch (e) {
  set("failed", { error: "whatsapp-web.js is not installed: run start-windows.bat (or npm install in backend/whatsapp_bridge)" });
}

let client = null;
let stopping = false;
function start() {
  if (!lib) return;
  const { Client, LocalAuth } = lib;
  const puppeteer = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
  if (process.env.CHROME_PATH) puppeteer.executablePath = process.env.CHROME_PATH;
  client = new Client({ authStrategy: new LocalAuth({ dataPath: SESSION_DIR }), puppeteer });
  set("starting", { qr: null, me: null });
  client.on("qr", async (qr) => set("qr", { qr: await toDataUrl(qr) }));
  client.on("authenticated", () => set("authenticating", { qr: null }));
  client.on("auth_failure", (msg) => set("failed", { error: `login failed: ${msg}. Disconnect, then scan a new QR code` }));
  client.on("ready", () => set("ready", { qr: null, me: client.info && client.info.wid ? client.info.wid.user : null }));
  client.on("disconnected", (reason) => {
    set("disconnected", { qr: null, error: `WhatsApp disconnected this device (${reason})` });
    if (reason === "LOGOUT" || stopping) return; // unlinked: a new QR code only when the administrator presses Connect
    // connection lost: start again in 15 s (with a valid session no new QR code is needed)
    const old = client;
    setTimeout(async () => {
      if (client !== old || stopping) return;
      try { await old.destroy(); } catch { /* already gone */ }
      start();
    }, 15000);
  });
  client.on("message_ack", (msg, ack) => {
    acks.set(msg.id._serialized, ack);
    if (acks.size > 500) acks.delete(acks.keys().next().value);
  });
  client.initialize().catch((e) => set("failed", { error: `WhatsApp Web did not start: ${String(e && e.message || e).slice(0, 200)}` }));
}

async function send({ to, text, image }) {
  if (st.state !== "ready") return [409, { error: `WhatsApp is not connected (${st.state})`, code: "not_ready" }];
  const digits = String(to || "").replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return [422, { error: "the phone number needs the country code, e.g. +91 98123 45678", code: "bad_number" }];
  const number = await client.getNumberId(digits);
  if (!number) return [422, { error: `${"+" + digits.slice(0, 3)}… is not a WhatsApp number`, code: "not_on_whatsapp" }];
  let content = String(text || "").slice(0, 3500);
  let options = {};
  if (image && image.data) {
    content = new lib.MessageMedia(image.mime || "image/jpeg", image.data, image.filename || "visitor.jpg");
    options = { caption: String(text || "").slice(0, 1000) };
  }
  const msg = await client.sendMessage(number._serialized, content, options);
  const id = msg && msg.id ? msg.id._serialized : null;
  if (!id) return [502, { error: "WhatsApp Web did not return a message id", code: "no_id" }];
  acks.set(id, typeof msg.ack === "number" ? msg.ack : 0);
  return [200, { id }];
}

async function logout() {
  try {
    if (client) await client.logout();
  } catch { /* already gone */ }
  try {
    if (client) await client.destroy();
  } catch { /* already gone */ }
  start();
  return [200, { ok: true }];
}

function body(req) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const parts = [];
    req.on("data", (c) => {
      n += c.length;
      if (n > 12 * 1024 * 1024) { reject(new Error("too large")); req.destroy(); } else parts.push(c);
    });
    req.on("end", () => {
      try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString()) : {}); } catch (e) { reject(e); }
    });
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
    if (req.method === "POST" && url.pathname === "/send") return reply(...(await send(await body(req))));
    if (req.method === "POST" && url.pathname === "/logout") return reply(...(await logout()));
    if (FAKE && req.method === "POST" && url.pathname === "/__fake") return reply(200, lib.control(client, await body(req)));
    reply(404, { error: "not found" });
  } catch (e) {
    reply(500, { error: String(e && e.message || e).slice(0, 300), code: "bridge_error" });
  }
});
server.listen(PORT, "127.0.0.1", () => {
  console.log(`bridge: listening on 127.0.0.1:${PORT}${FAKE ? " (TEST DOUBLE, not WhatsApp)" : ""}`);
  start();
});
const stop = async () => {
  stopping = true;
  try { if (client) await client.destroy(); } catch { /* exiting */ }
  process.exit(0);
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
