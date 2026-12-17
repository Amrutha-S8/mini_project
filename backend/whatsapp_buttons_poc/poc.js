#!/usr/bin/env node
/**
 * PROOF OF CONCEPT, UNOFFICIAL: does WhatsApp show real APPROVE / DENY quick-reply buttons sent through Baileys,
 * and do the taps come back? Run it on your own computer with your phone at hand. It never opens the door and does
 * not touch the Smart Home Security database: it only prints and records what happened.
 *
 *   node poc.js --admin +919876543210 [--photo path.jpg] [--other +91...]
 *
 * It links as a NEW linked device (its own session in backend/data/baileys-poc/session, separate from the
 * whatsapp-web.js session in backend/data/whatsapp-session, which it never reads or changes).
 * Results: backend/data/baileys-poc/results.jsonl (phone numbers masked).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RequestBook, digits } from "./lib/approval-buttons.js";
import { ButtonAlerts, mask } from "./lib/session.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(HERE, "..", "data", "baileys-poc");
const SESSION = path.join(DATA, "session");
const RESULTS = path.join(DATA, "results.jsonl");
const WWEBJS_SESSION = path.resolve(HERE, "..", "data", "whatsapp-session");

function args(argv) {
  const a = { ttl: 120, shortTtl: 30 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => argv[++i];
    if (k === "--admin") a.admin = v();
    else if (k === "--photo") a.photo = v();
    else if (k === "--other") a.other = v();
    else if (k === "--pair") a.pair = true;
    else if (k === "--help" || k === "-h") a.help = true;
    else throw new Error(`unknown option ${k}`);
  }
  return a;
}

function newestSnapshot() {
  const dir = path.resolve(HERE, "..", "data", "snapshots");
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => /\.jpe?g$/i.test(f)).map((f) => path.join(dir, f));
  files.sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs);
  return files[0] || null;
}

const stamp = () => new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium" });
const rid = (n) => `${n}${crypto.randomInt(100, 999)}`;

async function main() {
  const opt = args(process.argv.slice(2));
  if (opt.help || !opt.admin) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0]);
    process.exit(opt.help ? 0 : 2);
  }
  if (path.resolve(SESSION) === path.resolve(WWEBJS_SESSION)) throw new Error("refusing to use the whatsapp-web.js session");
  const photoPath = opt.photo || newestSnapshot();
  if (!photoPath || !fs.existsSync(photoPath)) throw new Error("no visitor photo: pass --photo <file.jpg> (or keep a snapshot in backend/data/snapshots)");
  const photo = fs.readFileSync(photoPath);

  let B;
  try {
    B = await import("baileys");
  } catch {
    throw new Error("Baileys is not installed: run  npm install  in backend/whatsapp_buttons_poc");
  }
  const makeWASocket = B.default || B.makeWASocket;
  const pino = (await import("pino")).default;
  const QR = await import("qrcode");
  fs.mkdirSync(SESSION, { recursive: true, mode: 0o700 });

  const record = (r) => {
    const line = { at: new Date().toISOString(), ...r };
    fs.appendFileSync(RESULTS, JSON.stringify(line) + "\n");
    const tag = r.type === "button_reply" ? (r.accepted ? `ACCEPTED ${r.action}` : `REJECTED (${r.reason})`) : r.type;
    console.log(`[${line.at}] ${tag} ${r.requestId ? "#" + r.requestId : ""} ${r.from ? "from " + r.from : ""} ${r.to ? "to " + r.to : ""}`);
  };

  const book = new RequestBook({ key: crypto.randomBytes(32), adminNumber: opt.admin });
  let alerts = null;
  let sentPlan = false;

  async function connect() {
    const { state, saveCreds } = await B.useMultiFileAuthState(SESSION);
    const { version } = await B.fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
    const sock = makeWASocket({ auth: state, version, logger: pino({ level: "silent" }), browser: B.Browsers.windows("Smart Home Security PoC"),
                                markOnlineOnConnect: false, syncFullHistory: false });
    sock.ev.on("creds.update", saveCreds);
    if (opt.pair && !state.creds.registered) {
      setTimeout(async () => {
        const code = await sock.requestPairingCode(digits(opt.admin));
        console.log(`\nPairing code: ${code}  (WhatsApp > Linked devices > Link a device > Link with phone number instead)\n`);
      }, 3000);
    }
    sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
      if (qr && !opt.pair) {
        console.log("\nScan with WhatsApp on the phone of the account that SENDS the alerts: Settings > Linked devices > Link a device\n");
        console.log(await QR.toString(qr, { type: "terminal", small: true }));
        await QR.toFile(path.join(DATA, "qr.png"), qr).catch(() => {});
      }
      if (connection === "close") {
        const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output && lastDisconnect.error.output.statusCode;
        record({ type: "disconnected", code });
        // fail closed: while disconnected nothing is decided; pending requests simply expire
        if (code === B.DisconnectReason.loggedOut) {
          console.log("This linked device was logged out. Delete backend/data/baileys-poc/session and run again to link it again.");
          process.exit(1);
        }
        setTimeout(connect, 5000);
      }
      if (connection === "open") {
        const me = digits(sock.user.id.split("@")[0].split(":")[0]);
        alerts = alerts ? Object.assign(alerts, { sock }) : new ButtonAlerts({ sock, helpers: B, book, onEvent: record });
        record({ type: "connected", me: mask(me) });
        if (me === digits(opt.admin)) console.log("NOTE: the administrator is this same account, so the alerts go to your \"Message yourself\" chat.");
        if (!sentPlan) {
          sentPlan = true;
          await sendPlan(alerts, opt, photo).catch((e) => record({ type: "send_failed", error: String(e && e.message || e).slice(0, 300) }));
        }
      }
    });
    sock.ev.on("messages.upsert", (u) => alerts && alerts.handleUpsert(u).catch((e) => record({ type: "reply_error", error: String(e.message || e).slice(0, 200) })));
  }

  async function sendPlan(a, o, img) {
    const plan = [
      { requestId: rid("A"), ttl: o.ttl, test: "tap APPROVE (test 3), then tap DENY on the same message (duplicate test 7)" },
      { requestId: rid("D"), ttl: o.ttl, test: "tap DENY (test 4)" },
      { requestId: rid("E"), ttl: o.shortTtl, test: `wait more than ${o.shortTtl} s, then tap APPROVE (expiry test 6)` },
    ];
    for (const p of plan) {
      await a.sendAlert({ to: o.admin, requestId: p.requestId, photo: img, ttlSeconds: p.ttl, when: stamp() });
      console.log(`  #${p.requestId}: ${p.test}`);
    }
    if (o.other) {
      const id = rid("U");
      await a.sendAlert({ to: o.other, requestId: id, photo: img, ttlSeconds: o.ttl, when: stamp() });
      console.log(`  #${id} went to ${mask(digits(o.other))}: tap APPROVE on THAT phone; it must be REJECTED (unauthorized test 8)`);
    }
    console.log("\nOn the phone: check that the photo shows and that APPROVE and DENY are real buttons (test 1 and 2).");
    console.log(`Every reply is printed here and written to ${RESULTS}. Press Ctrl+C to finish.\n`);
  }

  await connect();
}

main().catch((e) => {
  console.error(`poc: ${e.message || e}`);
  process.exit(1);
});
