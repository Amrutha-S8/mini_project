/**
 * Virtual door, administrator approval and voice, end to end in Chrome (Chromium, fake camera) against the real backend
 * with a TEST DOUBLE face analyzer (backend/tests/ui_door_server.py: the test chooses which face the camera "sees").
 * Not a real webcam or real face recognition; TextBee (SMS) is a local fake (outbox.jsonl), nothing is sent. WhatsApp is off here.
 *
 *   node scripts/door-test.mjs <outDir> [port]
 *
 * A registered + allowed -> DOOR OPEN, welcome, relock -> DOOR CLOSED, "now closed"
 * B registered, deactivated -> DOOR CLOSED – ACCESS DENIED, denial voice, no unlock
 * C unknown -> UNKNOWN PERSON DETECTED, DOOR CLOSED – WAITING FOR APPROVAL, request + homeowner alert, one announcement
 * D the decision arrives by the signed WhatsApp link (POST /api/approvals with the admin token) -> MANUAL ALLOW -> DOOR OPEN, approval voice
 * E rejection arrives the same way -> DOOR CLOSED – ACCESS DENIED, rejection voice. No local Approve / Reject buttons anywhere
 * F no answer -> expired after the HOLD timeout (20 s here), expiry voice, cannot be approved later
 * H mute / unmute, voice only after a click (Chrome autoplay rule); the Dashboard shows no door panel
 * G backend stopped -> DOOR CLOSED (never open)
 */
import { createRequire } from "node:module";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [out = "screenshots/door", port = "8792"] = process.argv.slice(2);
const base = `http://127.0.0.1:${port}`;
const here = dirname(fileURLToPath(import.meta.url));
const BE = join(here, "..", "..", "backend");
const DATA = join(out, "data");
rmSync(DATA, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
  console.error(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  [${String(detail).slice(0, 200)}]`}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { "content-type": "application/json", origin: base };
const api = async (p, init) => (await fetch(base + p, init)).json();
const who = (w) => fetch(`${base}/__test__/who`, { method: "POST", headers: H, body: JSON.stringify({ who: w }) });
const outbox = () => (existsSync(join(DATA, "outbox.jsonl")) ? readFileSync(join(DATA, "outbox.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

const ADMIN_TOKEN = "door-test-admin-" + Math.random().toString(36).slice(2, 14);
const BE_DIR = BE;
const server = spawn("python3", ["tests/ui_door_server.py", DATA, port], { cwd: BE, stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, SHS_TEST_ADMIN_TOKEN: ADMIN_TOKEN } });
// a decision as the administrator makes it from WhatsApp: the signed link the alert carries (read from the backend's
// database by tests/issue_approval_links.py instead of from a phone) and the explicit POST with the admin token
const linksFor = (holdId, dataDir, dbFile, timeoutS) => JSON.parse(execFileSync("python3", ["tests/issue_approval_links.py", dataDir, dbFile, String(holdId), String(timeoutS)],
  { cwd: BE_DIR, env: process.env }).toString());
const answerByLink = (holdId, action, dataDir, dbFile, timeoutS, token) => {
  const act = action === "ALLOW" ? "approve" : "reject";
  return fetch(`${base}/api/approvals/${linksFor(holdId, dataDir, dbFile, timeoutS)[act]}`, { method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ action: act }) });
};
const answer = (id, action) => answerByLink(id, action, DATA, join(DATA, "door.db"), HOLD_TIMEOUT(), ADMIN_TOKEN);
let HOLD_S_SET = 20;
const HOLD_TIMEOUT = () => HOLD_S_SET;
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(base + "/api/health")).ok) break; } catch { /* starting */ }
  await sleep(250);
}
await fetch(base + "/api/settings/alerts", { method: "PATCH", headers: H, body: JSON.stringify({ method: "both" }) });
// the HOLD timeout the homeowner set in Settings (shortened here so the expiry can be watched)
const HOLD_S = (await (await fetch(base + "/api/settings/system", { method: "PATCH", headers: H, body: JSON.stringify({ hold_timeout_s: 20 }) })).json()).hold_timeout_s;
HOLD_S_SET = HOLD_S;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-zygote", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["camera"] });
// record what would be spoken (headless Chromium has no audio): same API, the text is kept in window.__spoken
await ctx.addInitScript(() => {
  window.__spoken = [];
  const fake = {
    speaking: false, pending: false,
    speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 300); },
    cancel() {}, getVoices: () => [],
    addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
});
const errors = [];
const live = await ctx.newPage();
const dash = await ctx.newPage();
for (const p of [live, dash]) p.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
await dash.goto(`${base}/#/dashboard`, { waitUntil: "load" });
await live.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
await live.bringToFront();
await live.mouse.click(5, 5); // a click on the page: Chrome then allows speech
await sleep(3000);

const title = (p) => p.locator('[data-testid="door-title"]').first().innerText().catch(() => "");
const detail = (p) => p.locator('[data-testid="door-detail"]').first().innerText().catch(() => "");
const spoken = (p = live) => p.evaluate(() => window.__spoken.slice());
const waitFor = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(250); } return false; };
const OPEN = "✓ DOOR OPEN", CLOSED = "🔒 DOOR CLOSED", WAITING = "🔒 DOOR CLOSED – WAITING FOR APPROVAL", DENIED = "🔒 DOOR CLOSED – ACCESS DENIED";
const P = {
  welcome: "Welcome, Asha. Your access is approved. The door is open. You can enter, please.",
  closed: "The door is now closed. Thank you.",
  denied: "Sorry, your identity is recognized, but you are not eligible to enter. Please contact the administrator.",
  unknown: "Please wait. Your access is waiting for admin approval.",
  approved: "The admin has approved your access. The door is open. Please enter.",
  rejected: "Your access has been denied by the admin. Entry is not permitted.",
  expired: "Your access request has expired. The door will remain closed. Please contact the administrator.",
};
const count = (arr, t) => arr.filter((x) => x === t).length;
const pending = async () => (await api("/api/access/decisions?pending_holds=true&limit=10")).items;
const lastDecision = async () => (await api("/api/access/decisions?limit=1")).items[0];
const leave = async () => { await who(null); await sleep(2500); };

try {
  check("Start: door closed on Live Monitoring; the Dashboard shows no door panel", (await waitFor(async () => (await title(live)) === CLOSED, 10000))
    && (await dash.locator('[data-testid="door-title"]').count()) === 0, `${await title(live)} / dashboard doors: ${await dash.locator('[data-testid="door-title"]').count()}`);
  check("No ALLOW / DENY / HOLD words on the camera page", !/\b(ALLOW|DENY|HOLD)\b/.test(await live.locator(".camera-card").innerText()));

  // ---------------- A
  await who("amrutha_close");
  const openA = await waitFor(async () => (await title(live)) === OPEN, 15000);
  const doorA = await api("/api/door");
  check("A: registered, allowed person -> DOOR OPEN only after the backend unlocked", openA && doorA.state === "UNLOCKED" && (await detail(live)).startsWith("Asha"),
    `${await title(live)} ${await detail(live)} door=${doorA.state}`);
  check("A: the face box shows the name and the door, with the similarity", await live.locator(".face-label", { hasText: "Asha" }).count() > 0
    && await live.locator('[data-testid="face-door"]', { hasText: OPEN }).count() > 0 && await live.locator(".face-box", { hasText: "sim" }).count() > 0);
  await live.screenshot({ path: `${out}/A-open-live.png` });
  await dash.screenshot({ path: `${out}/A-open-dashboard.png` });
  check("H: the Dashboard tab, never clicked, says nothing yet (Chrome autoplay rule) and shows why",
    (await dash.locator('[data-testid="voice-toggle"]').getAttribute("data-state")) === "blocked" && (await spoken(dash)).length === 0);
  check("A: welcome announcement", await waitFor(async () => (await spoken()).includes(P.welcome), 4000), JSON.stringify(await spoken()));
  await leave();
  check("A: relocks by itself after the relock time -> DOOR CLOSED", await waitFor(async () => (await title(live)) === CLOSED && (await api("/api/door")).state === "LOCKED", 12000),
    await title(live));
  check("A: 'The door is now closed' announcement", await waitFor(async () => (await spoken()).includes(P.closed), 4000), JSON.stringify(await spoken()));
  check("A: the welcome was said once", count(await spoken(), P.welcome) === 1, JSON.stringify(await spoken()));

  // ---------------- B
  await who("ravi");
  const deniedB = await waitFor(async () => (await title(live)) === DENIED, 15000);
  const dB = await lastDecision();
  check("B: registered but not allowed -> DOOR CLOSED – ACCESS DENIED with the name and reason", deniedB && (await detail(live)).includes("Ravi") && /deactivated/.test(await detail(live))
    && dB.outcome === "DENY" && dB.member_name === "Ravi" && (await api("/api/door")).state === "LOCKED", `${await detail(live)} ${JSON.stringify(dB).slice(0, 120)}`);
  check("B: denial announcement", await waitFor(async () => (await spoken()).includes(P.denied), 4000), JSON.stringify(await spoken()));
  check("B: no approval request for a registered, refused person", (await pending()).length === 0);
  await live.screenshot({ path: `${out}/B-denied.png` });
  await leave();

  // ---------------- C
  const sentBefore = outbox().length;
  await who("stranger");
  const waitC = await waitFor(async () => (await title(live)) === WAITING, 15000);
  check("C: unknown -> UNKNOWN PERSON DETECTED and DOOR CLOSED – WAITING FOR APPROVAL", waitC && await live.locator(".face-label", { hasText: "UNKNOWN PERSON DETECTED" }).count() > 0
    && (await detail(live)) === "UNKNOWN PERSON DETECTED" && (await api("/api/door")).state === "LOCKED", `${await title(live)} / ${await detail(live)}`);
  const holdsC = await pending();
  check("C: one approval request recorded by AccessEngine", holdsC.length === 1 && holdsC[0].member_id === null && holdsC[0].outcome === "HOLD", JSON.stringify(holdsC).slice(0, 160));
  check("C: the Dashboard shows no door panel; nowhere a local Approve / Reject", (await dash.locator('[data-testid="door-title"]').count()) === 0
    && (await dash.locator('[data-testid="door-approve"]').count()) === 0 && (await live.locator('[data-testid="door-approve"], [data-testid="door-reject"]').count()) === 0
    && (await live.getByRole("button", { name: /^(Approve|Reject)$/ }).count()) === 0);
  check("C: Live Monitoring shows the request and WAITING FOR ADMIN APPROVAL VIA WHATSAPP",
    new RegExp(`Request #${holdsC[0].id} · .* · WAITING FOR ADMIN APPROVAL VIA WHATSAPP`).test(await live.locator('[data-testid="door-waiting"]').innerText().catch(() => "")),
    await live.locator('[data-testid="door-waiting"]').innerText().catch(() => ""));
  await sleep(6000); // the visitor stays in front of the camera
  check("C: still one request and one announcement after more frames", (await pending()).length === 1 && count(await spoken(), P.unknown) === 1, JSON.stringify(await spoken()));
  const alerts = outbox().slice(sentBefore);
  check("C: the administrator is alerted by SMS (local fake; Submitted, not delivered)",
    alerts.some((a) => a.kind === "sms" && /Unknown visitor detected/.test(a.text)), JSON.stringify(alerts));
  const hist = (await api("/api/notifications/history")).items.filter((h) => h.event_type === "access_decision" && /UNKNOWN PERSON/.test(h.text));
  check("C: notification history is honest (Submitted, never Delivered without a report)", hist.length === 1 && hist.every((h) => h.status === "submitted"), JSON.stringify(hist.map((h) => h.status)));
  await live.screenshot({ path: `${out}/C-waiting.png` });

  // ---------------- D (WhatsApp is off in this test server: the signed link is read from the database instead of a phone)
  check("D: the old direct route is closed", (await fetch(`${base}/api/access/holds/${holdsC[0].id}/resolve`, { method: "POST", headers: H, body: JSON.stringify({ action: "ALLOW" }) })).status === 410);
  await answer(holdsC[0].id, "ALLOW");
  const openD = await waitFor(async () => (await title(live)) === OPEN, 8000);
  const dD = await lastDecision();
  check("D: Approve -> AccessEngine records a MANUAL ALLOW for the request, then DOOR OPEN", openD && dD.outcome === "ALLOW" && dD.kind === "MANUAL" && dD.parent_id === holdsC[0].id
    && (await api("/api/door")).state === "UNLOCKED", JSON.stringify(dD).slice(0, 160));
  check("D: approval announcement", await waitFor(async () => (await spoken()).includes(P.approved), 4000), JSON.stringify(await spoken()));
  const again = await answer(holdsC[0].id, "ALLOW");
  check("D: the same request cannot be approved twice", again.status === 409);
  await live.screenshot({ path: `${out}/D-approved.png` });
  await leave();
  await waitFor(async () => (await title(live)) === CLOSED, 12000);

  // ---------------- E
  await who("stranger");
  await waitFor(async () => (await title(live)) === WAITING, 15000);
  const holdE = (await pending())[0];
  await answer(holdE.id, "DENY");
  const deniedE = await waitFor(async () => (await title(live)) === DENIED, 8000);
  const dE = await lastDecision();
  check("E: Reject -> DOOR CLOSED – ACCESS DENIED, recorded", deniedE && dE.outcome === "DENY" && dE.kind === "MANUAL" && (await api("/api/door")).state === "LOCKED",
    `${await title(live)} ${JSON.stringify(dE).slice(0, 120)}`);
  check("E: rejection announcement", await waitFor(async () => (await spoken()).includes(P.rejected), 4000), JSON.stringify(await spoken()));
  await live.screenshot({ path: `${out}/E-rejected.png` });
  await leave();

  // ---------------- F
  await who("stranger");
  await waitFor(async () => (await title(live)) === WAITING, 15000);
  const holdF = (await pending())[0];
  const expired = await waitFor(async () => (await lastDecision()).kind === "TIMEOUT", (HOLD_S + 10) * 1000);
  check("F: no answer -> the backend expires the request (TIMEOUT DENY), door stays closed", expired && (await api("/api/door")).state === "LOCKED"
    && (await waitFor(async () => (await title(live)) === DENIED && /expired/i.test(await detail(live)), 5000)), `${await title(live)} ${await detail(live)}`);
  check("F: expiry announcement", await waitFor(async () => (await spoken()).includes(P.expired), 4000), JSON.stringify(await spoken()));
  const late = await answer(holdF.id, "ALLOW");
  check("F: an expired request cannot be approved", [409, 410].includes(late.status) && (await api("/api/door")).state === "LOCKED", late.status);
  await live.screenshot({ path: `${out}/F-expired.png` });
  await leave();

  // ---------------- H
  await live.locator('[data-testid="voice-toggle"]').click();
  check("H: mute", (await live.locator('[data-testid="voice-toggle"]').getAttribute("data-state")) === "muted");
  const before = (await spoken()).length;
  await sleep(31000); // past the repeat window for Asha
  await who("amrutha_close");
  await waitFor(async () => (await title(live)) === OPEN, 15000);
  await sleep(1500);
  check("H: muted: the door opens, nothing is said", (await title(live)) === OPEN && (await spoken()).length === before, JSON.stringify((await spoken()).slice(before)));
  await live.locator('[data-testid="voice-toggle"]').click();
  check("H: unmute", (await live.locator('[data-testid="voice-toggle"]').getAttribute("data-state")) === "on");
  const all = await spoken();
  check("H: each situation was announced once (three separate unknown visits = three requests)",
    count(all, P.welcome) === 1 && count(all, P.denied) === 1 && count(all, P.approved) === 1 && count(all, P.rejected) === 1 && count(all, P.expired) === 1
    && count(all, P.unknown) === 3, JSON.stringify(all.map((t) => t.slice(0, 25))));

  // ---------------- G
  server.kill("SIGTERM");
  const closedG = await waitFor(async () => (await title(live)) === CLOSED && /Backend unavailable/.test(await detail(live)), 20000);
  check("G: backend stopped while the door was open -> shown CLOSED, never open", closedG, `${await title(live)} / ${await detail(live)}`);
  await live.screenshot({ path: `${out}/G-backend-down.png` });
  check("No page errors", errors.length === 0, errors.join(" | "));
} catch (e) {
  check("test run completed", false, String(e).slice(0, 300));
} finally {
  await browser.close();
  if (server.exitCode === null) server.kill("SIGTERM");
}
console.log(JSON.stringify({ results }, null, 1));
console.error(`door: PASS ${results.filter((r) => r.result === "PASS").length} / ${results.length}`);
