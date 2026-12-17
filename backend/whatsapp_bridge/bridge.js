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
const fs = require("node:fs");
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

// Keep the bridge process alive on Windows EBUSY unlink races (e.g. LocalAuth.logout while Chromium still exits)
// or transient Puppeteer frame rejections so Settings stays responsive and can reconnect/show a fresh QR code.
process.on("unhandledRejection", (reason) => {
  const msg = String((reason && reason.message) || reason || "");
  console.error("[WhatsApp] Unhandled rejection:", msg.slice(0, 300));
  if (/EBUSY|resource busy|Target closed|Session closed|Protocol error/i.test(msg)) {
    if (st.state !== "disconnected" && st.state !== "qr") {
      set("disconnected", { qr: null, error: "WhatsApp session closed; click Reconnect or Connect to link again." });
    }
  }
});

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
let reconnectTimer = null;
let reconnectAttempts = 0;
let initializing = false;  // Guard against racing multiple start() calls during initialization
const AUTH_STALL_MS = 120_000;
const MAX_BACKOFF_MS = 60_000;
const LOCK_PATH = path.join(path.dirname(SESSION_DIR), "whatsapp-process.lock");

function acquireLock() {
  if (FAKE) return;
  fs.mkdirSync(path.dirname(LOCK_PATH), { recursive: true });
  try {
    const fd = fs.openSync(LOCK_PATH, "wx");
    fs.writeFileSync(fd, String(process.pid));
    fs.closeSync(fd);
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    const oldPid = Number(fs.readFileSync(LOCK_PATH, "utf8").trim());
    let alive = false;
    if (Number.isInteger(oldPid) && oldPid > 0 && oldPid !== process.pid) {
      try {
        process.kill(oldPid, 0);
        alive = true;
      } catch (e) {
        alive = e.code === "EPERM";
      }
    }
    if (alive) throw new Error(`Another WhatsApp bridge process is already running (PID ${oldPid})`);
    fs.unlinkSync(LOCK_PATH);
    acquireLock();
  }
}

function releaseLock() {
  if (FAKE) return;
  try {
    const owner = Number(fs.readFileSync(LOCK_PATH, "utf8").trim());
    if (owner === process.pid) fs.unlinkSync(LOCK_PATH);
  } catch { /* ignore */ }
}

function armWatchdog(cur) {
  if (authWatchdog) clearTimeout(authWatchdog);
  if (FAKE) return;
  authWatchdog = setTimeout(async () => {
    if (client !== cur || stopping) return;
    if (st.state === "starting" || st.state === "authenticating") {
      console.log(`bridge: stalled in ${st.state} for ${AUTH_STALL_MS / 1000}s; reconnecting with backoff`);
      set("disconnected", { qr: null, error: "WhatsApp Web stalled while connecting; reconnecting automatically" });
      try { await cur.destroy(); } catch { /* already gone */ }
      if (!stopping && client === cur) scheduleReconnect("startup stall");
    }
  }, AUTH_STALL_MS);
  if (typeof authWatchdog.unref === "function") authWatchdog.unref();
}

function scheduleReconnect(reasonLabel) {
  if (stopping) return;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  const delay = Math.min(MAX_BACKOFF_MS, 3000 * (2 ** Math.min(reconnectAttempts, 5)));
  reconnectAttempts += 1;
  console.log(`bridge: scheduling reconnect #${reconnectAttempts} in ${Math.round(delay / 1000)}s (${reasonLabel})`);
  const expected = client;
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (stopping || client !== expected) return;
    try { if (expected) await expected.destroy(); } catch { /* already gone */ }
    if (!stopping && client === expected) start();
  }, delay);
  if (typeof reconnectTimer.unref === "function") reconnectTimer.unref();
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

function attachBrowserDiagnostics(clientInstance) {
  // Capture browser/page lifecycle events to diagnose page load failures
  // These listeners help identify network blocks, page crashes, or Chromium compatibility issues
  
  // Listen for browser disconnection
  clientInstance.on("error", (err) => {
    const msg = String((err && err.message) || err || "").slice(0, 300);
    console.error(`[Diagnostic] Bridge error: ${msg}`);
  });
  
  // Hook into the initialize method to capture browser/page state
  const origInitialize = clientInstance.initialize.bind(clientInstance);
  clientInstance.initialize = async function() {
    console.log(`[Diagnostic] Starting Puppeteer initialization...`);
    const startTime = Date.now();
    try {
      // This async call will trigger the browser launch internally
      const result = await origInitialize();
      const elapsed = Date.now() - startTime;
      console.log(`[Diagnostic] Puppeteer initialized successfully in ${elapsed}ms`);
      
      // After successful browser launch, attach page diagnostics
      if (clientInstance.pupBrowser) {
        const isConnected = clientInstance.pupBrowser.isConnected();
        console.log(`[Diagnostic] Browser connected: ${isConnected}, PID: ${clientInstance.pupBrowser.process()?.pid || 'unknown'}`);
        
        clientInstance.pupBrowser.on("disconnected", () => {
          console.error(`[Diagnostic] BROWSER DISCONNECTED unexpectedly`);
        });
        
        clientInstance.pupBrowser.on("close", () => {
          console.error(`[Diagnostic] BROWSER CLOSED unexpectedly`);
        });
      }
      
      if (clientInstance.pupPage) {
        const pageUrl = clientInstance.pupPage.url();
        console.log(`[Diagnostic] Page created and URL set to: ${pageUrl}`);
        
        clientInstance.pupPage.on("error", (err) => {
          console.error(`[Diagnostic] PAGE ERROR: ${String(err).slice(0, 300)}`);
        });
        
        clientInstance.pupPage.on("close", () => {
          console.error(`[Diagnostic] PAGE CLOSED unexpectedly`);
        });
        
        clientInstance.pupPage.on("framenavigated", (frame) => {
          console.log(`[Diagnostic] Frame navigated: ${frame.url()}`);
        });
        
        clientInstance.pupPage.on("framedetached", (frame) => {
          console.warn(`[Diagnostic] Frame detached: ${frame.url()}`);
        });
        
        // Capture console messages from the page
        clientInstance.pupPage.on("console", (msg) => {
          const type = msg.type().toUpperCase();
          const text = msg.text().slice(0, 200);
          console.log(`[Diagnostic] Page console.${msg.type()}: ${text}`);
          if (type === "ERROR" || type === "WARNING") {
            console.log(`[Diagnostic] ^^^ ${type} from page: ${text}`);
          }
        });
        
        // Capture failed network requests
        clientInstance.pupPage.on("requestfailed", (request) => {
          const url = request.url().slice(0, 150);
          const failure = request.failure().errorText;
          console.warn(`[Diagnostic] Request FAILED: ${url} - ${failure}`);
        });
      }
      
      return result;
    } catch (err) {
      const elapsed = Date.now() - startTime;
      const msg = String((err && err.message) || err || "").slice(0, 300);
      console.error(`[Diagnostic] Initialize FAILED after ${elapsed}ms: ${msg}`);
      
      // Attempt to get browser/page state at time of failure
      try {
        if (clientInstance.pupBrowser) {
          const isConnected = clientInstance.pupBrowser.isConnected();
          console.error(`[Diagnostic] Browser state at failure: connected=${isConnected}`);
        }
        if (clientInstance.pupPage) {
          const pageUrl = clientInstance.pupPage.url();
          console.error(`[Diagnostic] Page URL at failure: ${pageUrl}`);
          
          // Inspect page content to understand what is displayed
          try {
            const pageInfo = await clientInstance.pupPage.evaluate(() => {
              const title = document.title;
              const isLoginPage = window.location.href.includes('/login');
              const bodyText = document.body.innerText.slice(0, 500);
              const hasQRElement = document.querySelector('canvas') !== null || document.querySelector('img[alt*="qr"]') !== null;
              const hasLoginForm = document.querySelector('input[type="text"]') !== null || document.querySelector('input[type="password"]') !== null;
              const errorMsg = document.body.innerText.match(/(error|invalid|rejected|expired)/i) ? 'YES' : 'NO';
              return { title, isLoginPage, bodyText, hasQRElement, hasLoginForm, errorMsg };
            });
            
            console.error(`[Diagnostic] Page info at failure:`);
            console.error(`  - Title: "${pageInfo.title}"`);
            console.error(`  - Is /login page: ${pageInfo.isLoginPage}`);
            console.error(`  - Has QR element: ${pageInfo.hasQRElement}`);
            console.error(`  - Has login form: ${pageInfo.hasLoginForm}`);
            console.error(`  - Has error/invalid/rejected text: ${pageInfo.errorMsg}`);
            console.error(`  - Page body (first 500 chars): ${pageInfo.bodyText.replace(/\n/g, ' ').slice(0, 300)}`);
          } catch (evalErr) {
            console.error(`[Diagnostic] Could not evaluate page content at failure: ${String(evalErr).slice(0, 150)}`);
          }
        }
      } catch (e) {
        console.error(`[Diagnostic] Could not access browser/page state at failure: ${String(e).slice(0, 100)}`);
      }
      
      throw err;
    }
  };
}

function installLoginQrPatch(cur) {
  if (FAKE || typeof cur.inject !== "function" || cur._shsInjectPatched) return;
  cur._shsInjectPatched = true;
  const origInject = cur.inject.bind(cur);
  let activeInject = null;

  cur.inject = function shsInject() {
    if (activeInject) return activeInject;
    activeInject = (async () => {
      if (stopping || client !== cur || !cur.pupPage) return;
      const page = cur.pupPage;
      const authTimeout = (cur.options && cur.options.authTimeoutMs) || 60000;
      const Events = lib.Events || { QR_RECEIVED: "qr", AUTHENTICATION_FAILURE: "auth_failure" };

      // Poll via page.evaluate (CDP) instead of Puppeteer WaitTask/waitForFunction, which stalls on /login/.
      const deadline = Date.now() + authTimeout;
      let modeInfo = null;
      while (Date.now() < deadline && !stopping && client === cur) {
        if (!cur.pupPage || (cur.pupPage.isClosed && cur.pupPage.isClosed())) return;
        try {
          modeInfo = await cur.pupPage.evaluate(() => {
            if (!window.Debug || window.Debug.VERSION === undefined) return null;
            if (!location.pathname.startsWith("/login")) {
              const state = window.require?.("WAWebSocketModel")?.Socket?.state;
              if (state && state !== "OPENING" && state !== "UNLAUNCHED" && state !== "PAIRING") {
                return { mode: "socket", state };
              }
              return null;
            }
            const ref = window.require?.("WAWebConnModel")?.Conn?.ref;
            const hasKeys = Boolean(
              window.require?.("WAWebSignalStoreApi")?.waSignalStore &&
              window.require?.("WAWebUserPrefsInfoStore")?.waNoiseInfo &&
              window.require?.("WAWebUserPrefsMultiDevice")?.getADVSecretKey
            );
            if (ref && hasKeys) {
              return { mode: "login_qr" };
            }
            return null;
          });
        } catch (err) {
          const msg = String((err && err.message) || err || "");
          if (!/Execution context was destroyed|Cannot find context|Target closed/i.test(msg)) throw err;
        }
        if (modeInfo) break;
        await new Promise((r) => setTimeout(r, 300));
      }
      if (!modeInfo) {
        throw new Error(`Waiting failed: ${authTimeout}ms exceeded`);
      }
      if (modeInfo && modeInfo.mode === "socket") {
        return await origInject();
      }

      if (modeInfo && modeInfo.mode === "login_qr") {
        const authRes = await cur.authStrategy.onAuthenticationNeeded();
        if (authRes && authRes.failed) {
          cur.emit(Events.AUTHENTICATION_FAILURE, authRes.failureEventPayload);
          await cur.destroy();
          if (authRes.restart && !stopping && client === cur) return cur.initialize();
          return;
        }
        const expose = async (name, fn) => {
          try { await page.exposeFunction(name, fn); } catch (err) {
            if (!String((err && err.message) || err).includes("already exists")) throw err;
          }
        };
        await expose("onQRChangedEvent", async (qr) => {
          if (client === cur && !stopping) cur.emit(Events.QR_RECEIVED, qr);
        });
        await expose("onShsLoginTransition", () => {
          if (client === cur && !stopping) {
            setTimeout(() => { if (client === cur && !stopping) cur.inject().catch(() => {}); }, 250);
          }
        });
        await page.evaluate(async () => {
          if (window.__shsLoginQrActive) return;
          window.__shsLoginQrActive = true;
          const registrationInfo = await window.require("WAWebSignalStoreApi").waSignalStore.getRegistrationInfo();
          const noiseKeyPair = await window.require("WAWebUserPrefsInfoStore").waNoiseInfo.get();
          const staticKeyB64 = window.require("WABase64").encodeB64(noiseKeyPair.staticKeyPair.pubKey);
          const identityKeyB64 = window.require("WABase64").encodeB64(registrationInfo.identityKeyPair.pubKey);
          const advSecretKey = await window.require("WAWebUserPrefsMultiDevice").getADVSecretKey();
          const platform = window.require("WAWebCompanionRegClientUtils").DEVICE_PLATFORM;
          const getQR = (ref) => `${ref},${staticKeyB64},${identityKeyB64},${advSecretKey},${platform}`;
          const conn = window.require("WAWebConnModel").Conn;
          if (conn.ref) window.onQRChangedEvent(getQR(conn.ref));
          conn.on("change:ref", (_m, ref) => { if (ref) window.onQRChangedEvent(getQR(ref)); });
          // If WhatsApp transitions off /login/ without a full page reload, resume normal inject().
          const watch = setInterval(() => {
            if (!location.pathname.startsWith("/login")) {
              clearInterval(watch);
              if (typeof window.WWebJS === "undefined") window.onShsLoginTransition();
            }
          }, 500);
        });
      }
    })().finally(() => {
      activeInject = null;
    });
    return activeInject;
  };
}

function start() {
  if (!lib || stopping || initializing) return;  // Guard against double-start during initialization
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  const { Client, LocalAuth } = lib;
  console.log(`[Diagnostic] STARTING NEW CLIENT - SESSION_DIR="${SESSION_DIR}"`);
  const puppeteer = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
  if (process.env.CHROME_PATH) puppeteer.executablePath = process.env.CHROME_PATH;
  const userAgent =
    process.env.SHS_WHATSAPP_USER_AGENT ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
  // Increase authTimeoutMs from 30s default to 60s to allow slower WhatsApp Web page loads
  client = new Client({ 
    authStrategy: new LocalAuth({ dataPath: SESSION_DIR }), 
    puppeteer,
    userAgent,
    authTimeoutMs: 60000  // 60 seconds for page initialization
  });
  const cur = client;
  let wasAuthenticated = false;
  set("starting", { qr: null, me: null });
  initializing = true;  // Mark initialization as in-progress
  
  installLoginQrPatch(cur);
  // Attach diagnostic event listeners to detect actual page/browser failures
  attachBrowserDiagnostics(cur);
  
  armWatchdog(cur);
  client.on("qr", async (qr) => {
    if (client !== cur) return;
    clearWatchdog();
    initializing = false;  // QR reached, initialization complete
    set("qr", { qr: await toDataUrl(qr) });
  });
  client.on("authenticated", () => {
    if (client !== cur) return;
    wasAuthenticated = true;
    initializing = false;  // Authenticated, initialization progressing
    set("authenticating", { qr: null });
    armWatchdog(cur);
  });
  client.on("auth_failure", (msg) => {
    if (client !== cur) return;
    clearWatchdog();
    initializing = false;  // Failed, initialization complete
    set("failed", { error: `login failed: ${msg}. Disconnect, then scan a new QR code` });
  });
  client.on("ready", () => {
    if (client !== cur) return;
    wasAuthenticated = true;
    clearWatchdog();
    initializing = false;  // Ready, initialization complete
    reconnectAttempts = 0;
    set("ready", { qr: null, me: client.info && client.info.wid ? client.info.wid.user : null });
  });
  client.on("change_state", (stateName) => {
    if (client !== cur) return;
    console.log(`bridge: whatsapp-web state=${stateName}`);
  });
  client.on("disconnected", (reason) => {
    if (client !== cur) return;
    clearWatchdog();
    initializing = false;  // Disconnected, initialization complete (or stopped)
    numberCache.clear();
    if (reason === "LOGOUT" && !wasAuthenticated && !stopping) {
      // Unscanned login QR timed out on /login/ before linking; immediately refresh a new QR instead of sticking on LOGOUT.
      set("starting", { qr: null, me: null });
      scheduleReconnect("qr expired");
      return;
    }
    set("disconnected", { qr: null, error: `WhatsApp disconnected this device (${reason})` });
    if (reason === "LOGOUT" || stopping) return; // unlinked: preserve session info, wait for admin reconnect/Connect
    scheduleReconnect(`disconnected:${reason}`);
  });
  client.on("message_ack", (msg, ack) => {
    acks.set(msg.id._serialized, ack);
    if (acks.size > 500) acks.delete(acks.keys().next().value);
  });
  client.initialize().catch((e) => {
    if (client !== cur || stopping) return;
    clearWatchdog();
    initializing = false;  // Initialize error, mark initialization complete
    const errText = String((e && e.message) || e).slice(0, 200);
    set("disconnected", { error: `WhatsApp Web connection interrupted (${errText}); reconnecting...` });
    scheduleReconnect("initialize error");
  });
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
    if (req.method === "POST" && url.pathname === "/shutdown") { reply(200, { ok: true }); setTimeout(stop, 20); return; }
    if (FAKE && req.method === "POST" && url.pathname === "/__fake") return reply(200, lib.control(client, await body(req)));
    reply(404, { error: "not found" });
  } catch (e) {
    reply(500, { error: String(e && e.message || e).slice(0, 300), code: "bridge_error" });
  }
});
server.listen(PORT, "127.0.0.1", () => {
  try {
    acquireLock();
  } catch (err) {
    console.error(`bridge: ${err.message}`);
    process.exit(1);
  }
  console.log(`bridge: listening on 127.0.0.1:${PORT}${FAKE ? " (TEST DOUBLE, not WhatsApp)" : ""}`);
  start();
});
const stop = async () => {
  stopping = true;
  clearWatchdog();
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  const browserProc = client && client.pupBrowser && typeof client.pupBrowser.process === "function"
    ? client.pupBrowser.process()
    : null;
  try {
    if (client) {
      await Promise.race([
        client.destroy(),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    }
  } catch { /* exiting */ }
  try {
    if (browserProc && !browserProc.killed) browserProc.kill("SIGKILL");
  } catch { /* already dead */ }
  releaseLock();
  process.exit(0);
};
process.on("exit", releaseLock);
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
