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
const numberCache = new Map(); // digits -> { id: WhatsApp wid, exp: ms } (avoids slow RPC per alert)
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
let authWatchdog = null;
const AUTH_STALL_MS = 60_000;

function armWatchdog(cur) {
  if (authWatchdog) clearTimeout(authWatchdog);
  if (FAKE) return;
  authWatchdog = setTimeout(async () => {
    if (client !== cur || stopping) return;
    if (st.state === "starting" || st.state === "authenticating") {
      console.log(`bridge: stalled in ${st.state} for ${AUTH_STALL_MS / 1000}s; restarting client cleanly`);
      set("disconnected", { qr: null, error: "WhatsApp Web stalled while connecting; reconnecting automatically" });
      try { await cur.destroy(); } catch { /* already gone */ }
      if (!stopping && client === cur) start();
    }
  }, AUTH_STALL_MS);
  if (typeof authWatchdog.unref === "function") authWatchdog.unref();
}

function clearWatchdog() {
  if (authWatchdog) {
    clearTimeout(authWatchdog);
    authWatchdog = null;
  }
}

// ============================================================================
// SAFE WHATSAPP BROWSER-CLIENT RECOVERY: Detect and handle detached frames
// ============================================================================
function isWhatsAppPageUsable(c) {
  if (FAKE) return Boolean(c);
  try {
    const page = c && c.pupPage;
    if (!page) return false;
    if (page.isClosed && page.isClosed()) return false;
    const frame = page.mainFrame && page.mainFrame();
    if (!frame) return false;
    const detached = frame.isDetached && frame.isDetached();
    return detached === false; // explicitly false, not just falsy
  } catch (error) {
    console.error("[WhatsApp] Page usability check failed:", error.message);
    return false;
  }
}

async function sendWithRecovery(sendOperation) {
  if (!client) {
    throw new Error("[WhatsApp] Client is unavailable");
  }

  if (!isWhatsAppPageUsable(client)) {
    console.error("[WhatsApp] Browser page is detached or unavailable - recovery required");
    throw new Error("[WhatsApp] Browser session became invalid - reconnection required");
  }

  try {
    return await sendOperation();
  } catch (error) {
    const message = String((error && error.message) || error || "");

    // Detect frame/session errors that require reconnection
    if (
      message.includes("detached Frame") ||
      message.includes("Target closed") ||
      message.includes("Session closed") ||
      message.includes("Execution context was destroyed") ||
      message.includes("Page crashed")
    ) {
      console.error("[WhatsApp] Browser session became invalid:", message);
      // Do not retry with the same client - force reconnection
      throw new Error("[WhatsApp] Browser session invalid - reconnection required before retry");
    }

    throw error;
  }
}

function start() {
  if (!lib) return;
  const { Client, LocalAuth } = lib;
  const puppeteer = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
  if (process.env.CHROME_PATH) puppeteer.executablePath = process.env.CHROME_PATH;
  client = new Client({ authStrategy: new LocalAuth({ dataPath: SESSION_DIR }), puppeteer });
  const cur = client;
  set("starting", { qr: null, me: null });
  armWatchdog(cur);
  client.on("qr", async (qr) => { clearWatchdog(); set("qr", { qr: await toDataUrl(qr) }); });
  client.on("authenticated", () => { set("authenticating", { qr: null }); armWatchdog(cur); });
  client.on("auth_failure", (msg) => { clearWatchdog(); set("failed", { error: `login failed: ${msg}. Disconnect, then scan a new QR code` }); });
  client.on("ready", () => { clearWatchdog(); set("ready", { qr: null, me: client.info && client.info.wid ? client.info.wid.user : null }); });
  client.on("disconnected", (reason) => {
    clearWatchdog();
    numberCache.clear();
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
  
  // Use recovery wrapper to detect and handle detached frames
  try {
    return await sendWithRecovery(async () => {
      const digits_str = String(to || "").replace(/\D/g, "");
      if (digits_str.length < 8 || digits_str.length > 15) return [422, { error: "the phone number needs the country code, e.g. +91 98123 45678", code: "bad_number" }];
      const cached = !FAKE && numberCache.get(digits_str);
      let number = cached && cached.exp > Date.now() ? cached.id : null;
      if (!number) {
        number = await client.getNumberId(digits_str);
        if (!number) return [422, { error: `${"+" + digits_str.slice(0, 3)}… is not a WhatsApp number`, code: "not_on_whatsapp" }];
        if (!FAKE) {
          numberCache.set(digits_str, { id: number, exp: Date.now() + 30 * 60 * 1000 });
          if (numberCache.size > 100) numberCache.delete(numberCache.keys().next().value);
        }
      }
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
    });
  } catch (error) {
    const message = String((error && error.message) || error || "");
    if (message.includes("reconnection required")) {
      // Browser session is invalid - do not retry, signal that reconnection is needed
      return [502, { error: message, code: "session_invalid" }];
    }
    throw error;
  }
}

async function logout() {
  clearWatchdog();
  numberCache.clear();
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
  clearWatchdog();
  try { if (client) await client.destroy(); } catch { /* exiting */ }
  process.exit(0);
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
