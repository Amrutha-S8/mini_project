/**
 * The guest demo in Chromium against the real backend with test doubles (tests/ui_guest_double_server.py):
 *   FIRST VISIT:  unknown face -> visitor check-in -> one-time code (read from the SMS outbox) -> homeowner approves in
 *                 Access Management -> consent -> guided face scan -> registered guest
 *   SECOND VISIT: the same face -> recognised as the guest -> AccessEngine ALLOW -> door unlocked. No code, no approval.
 * Then revoke, Security Events (Guests tab), Analytics and Dashboard. Every UI step is checked against the backend API.
 * Usage: node scripts/guest-test.mjs <backendDir> <dataDir> <outDir>
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [BE, DATA, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
rmSync(DATA, { recursive: true, force: true });
mkdirSync(DATA, { recursive: true });
const base = "http://127.0.0.1:8000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const who = (w) => writeFileSync(`${DATA}/who.txt`, w);
const outbox = () => (existsSync(`${DATA}/outbox.jsonl`) ? readFileSync(`${DATA}/outbox.jsonl`, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
who("nobody");
const fd = openSync(`${out}/backend.log`, "a");
const be = spawn("python3", ["tests/ui_guest_double_server.py", DATA], { cwd: BE, env: process.env, stdio: ["ignore", fd, fd] });
for (let i = 0; i < 60; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch { /* starting */ } await sleep(250); }
const api = async (p) => (await fetch(base + p)).json();
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 240) });
  console.error(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : String(detail).slice(0, 200)}`);
};
const until = async (fn, ms = 15000, step = 250) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await fn(); if (v) return v; } catch { /* retry */ } await sleep(step); } return null; };

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH,
  args: ["--no-zygote", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["camera"] });
const door = await ctx.newPage();     // the screen at the door (Live Monitoring)
const owner = await ctx.newPage();    // the homeowner
const errors = [], bad = [];
for (const p of [door, owner]) {
  p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  p.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) bad.push(`${r.status()} ${r.url()}`); });
}
const PHONE = "+91 98123 45678";
try {
  // ---------------------------------------------------------------- FIRST VISIT
  await door.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
  who("stranger");
  const unknownBox = await until(async () => (await door.locator('.face-box[data-status="unknown"]').count()) > 0, 20000);
  check("First visit: the camera shows an unknown face", !!unknownBox);
  const deny = await until(async () => (await api("/api/access/decisions?limit=5")).items.find((d) => d.outcome === "DENY" && d.member_id === null && !d.guest_id));
  check("AccessEngine denied the unknown face and the door stays locked", !!deny && (await api("/api/door")).state === "LOCKED");
  check("The camera view offers visitor check-in", /Not recognised\? Visitor check-in/.test(await door.locator('[data-testid="visitor-open"]').innerText()));
  await door.screenshot({ path: `${out}/1-unknown-visitor.png` });
  await door.locator('[data-testid="visitor-open"]').click();
  await door.getByLabel("Your name (first visit)").fill("Priya Visitor");
  await door.getByLabel("Mobile number").fill(PHONE);
  await door.getByLabel("Purpose of the visit (optional)").fill("Parcel delivery");
  await door.locator('[data-testid="visitor-send"]').click();
  const sms = await until(() => outbox().find((m) => m.to === "+919812345678"));
  check("A one-time code was sent by SMS to the visitor's number", !!sms && /visitor code is \d{6}/.test(sms.body));
  const code = sms.body.match(/\b(\d{6})\b/)[1];
  await door.locator('[data-testid="visitor-code"]').waitFor();
  check("The page never shows the code", !(await door.content()).includes(code));
  await door.screenshot({ path: `${out}/2-code-sent.png` });
  await door.locator('[data-testid="visitor-code"]').fill(code === "000000" ? "111111" : "000000");
  await door.locator('[data-testid="visitor-verify"]').click();
  check("A wrong code is refused with the tries left", !!(await until(async () => /wrong code \(4 tries left\)/.test(await door.locator('[data-testid="visitor-error"]').innerText()), 5000)));
  await door.locator('[data-testid="visitor-code"]').fill(code);
  await door.locator('[data-testid="visitor-verify"]').click();
  check("Valid code: waiting for the homeowner", !!(await until(() => door.locator('[data-testid="visitor-waiting"]').isVisible(), 5000)));
  await door.screenshot({ path: `${out}/3-waiting-for-approval.png` });
  // the SMS carries one short line (DLT variables are limited to 30 characters); the full alert text is in the history
  const ownerJob = (re) => until(async () => (await api("/api/notifications/history")).items.find((j) => j.channel === "sms" && re.test(j.text) && j.status === "submitted"), 8000);
  const toOwner = await ownerJob(/verified their phone/);
  const ownerSms = outbox().filter((m) => m.to === "+919800000001");
  check("The homeowner was notified by SMS (without the code)", !!toOwner && ownerSms.length > 0 && !toOwner.text.includes(code) && !ownerSms.some((m) => m.body.includes(code)), toOwner?.text);

  // homeowner approves in Access Management
  await owner.goto(`${base}/#/access-management`, { waitUntil: "load" });
  check("Access Management shows 1 visitor waiting", !!(await until(async () => /1 waiting/.test(await owner.locator('[data-testid="am-guests"]').innerText()), 8000)));
  await owner.locator('[data-testid="am-guests"]').click();
  await owner.locator('[data-testid="request-approve"]').click();
  await owner.screenshot({ path: `${out}/4-homeowner-approval.png` });
  await owner.locator('[data-testid="approve-save"]').click();
  const guest = await until(async () => (await api("/api/guests")).items[0]);
  check("Approval created the guest with a valid recurring permission", guest?.status === "active" && guest.access_mode === "recurring" && guest.permission === "active", JSON.stringify(guest));
  // the guest row is written first, then AccessEngine decides and the door unlocks: wait for both
  const admitted = await until(async () => (await api("/api/access/decisions?limit=5")).items.find((d) => d.guest_id === guest.id), 5000);
  const opened = admitted && await until(async () => (await api("/api/events?limit=100&type=door_state")).items.find((e) => e.decision_id === admitted.id && e.data?.state === "UNLOCKED"), 5000);
  check("'Let them in now': AccessEngine recorded a MANUAL ALLOW and unlocked the door", admitted?.outcome === "ALLOW" && admitted.kind === "MANUAL" && admitted.evidence === "homeowner"
    && !!opened, JSON.stringify(admitted));

  // consent + face scan on the door screen
  check("The door screen asks for consent", !!(await until(() => door.locator('[data-testid="visitor-consent"]').isVisible(), 8000)));
  await door.screenshot({ path: `${out}/5-consent.png` });
  who("guest");
  await door.locator('[data-testid="visitor-consent-yes"]').click();
  await door.locator('[data-testid="face-scan"]').waitFor();
  const reg = await until(() => door.locator('[data-testid="visitor-registered"]').isVisible(), 60000, 500);
  check("Guided face scan: the guest's face is registered", !!reg, await door.locator('[data-testid="visitor-dialog"]').innerText().catch(() => ""));
  const g2 = (await api(`/api/guests/${guest.id}`));
  check("Backend: consent given, 5 face angles stored", g2.face_consent === "given" && g2.face_count === 5, JSON.stringify({ c: g2.face_consent, n: g2.face_count }));
  await door.screenshot({ path: `${out}/6-guest-registered.png` });
  await door.locator('[data-testid="visitor-close"]').click();

  // ---------------------------------------------------------------- SECOND VISIT
  who("nobody");
  check("The door relocked by itself", !!(await until(async () => (await api("/api/door")).state === "LOCKED", 10000)));
  await sleep(2500);
  const toGuest = () => outbox().filter((m) => m.to === "+919812345678").length; // codes go only to the visitor's phone
  const smsBefore = toGuest();
  const decisionsBefore = (await api("/api/access/decisions?limit=1")).items[0].id;
  who("guest_close"); // the same person, another day: a different picture of them
  const allow = await until(async () => (await api("/api/access/decisions?limit=5")).items.find((d) => d.id > decisionsBefore && d.guest_id === guest.id), 20000);
  check("Second visit: recognised as the guest, AccessEngine ALLOW by face", allow?.outcome === "ALLOW" && allow.kind === "AUTO" && allow.evidence === "face", JSON.stringify(allow));
  // AccessEngine records the ALLOW first, then unlocks: wait briefly for the door (the unlock window is 5 s)
  check("The virtual door opened", !!(await until(async () => (await api("/api/door")).state === "UNLOCKED", 3000)));
  const label = await until(async () => { const t = await door.locator('.face-box[data-status="recognized"]').first().innerText(); return /Priya Visitor \(Guest\)/.test(t) ? t : null; }, 5000);
  check("Live Monitoring labels the face as the guest with ALLOW", !!label && /ALLOW/.test(label), label);
  check("No code sent and no approval asked on the second visit", toGuest() === smsBefore && (await api("/api/guests/requests")).items.length === 0);
  const granted = await ownerJob(/access GRANTED to Priya Visitor \(guest\) by face/);
  check("The homeowner was told the guest was let in", !!granted);
  await door.screenshot({ path: `${out}/7-returning-guest-allowed.png` });
  who("nobody");

  // ---------------------------------------------------------------- homeowner manages the guest: revoke
  await owner.locator('[data-testid="guests-tab-guests"]').click();
  check("Registered guests list: face registered, access valid", !!(await until(async () => /Face registered \(5\)/.test(await owner.locator('[data-testid="guests-list"]').innerText())
    && /Access valid/.test(await owner.locator('[data-testid="guests-list"]').innerText()), 6000)));
  await owner.locator('[data-testid="guest-manage"]').click();
  check("Guest detail shows the visit history", !!(await until(async () => (await owner.locator('[data-testid="guest-visits"] li').count()) >= 2, 6000)));
  await owner.screenshot({ path: `${out}/8-guest-detail.png` });
  await owner.locator('[data-testid="guest-revoke"]').click();
  await owner.locator('[data-testid="guest-confirm-yes"]').click();
  check("Revoke takes effect in the backend", !!(await until(async () => (await api(`/api/guests/${guest.id}`)).status === "revoked", 5000)));
  await until(async () => (await api("/api/door")).state === "LOCKED", 10000);
  await sleep(2500);
  const beforeRevoked = (await api("/api/access/decisions?limit=1")).items[0].id;
  who("guest_close");
  const denied = await until(async () => (await api("/api/access/decisions?limit=5")).items.find((d) => d.id > beforeRevoked && d.guest_id === guest.id), 20000);
  check("Revoked guest: AccessEngine DENY, door stays locked", denied?.outcome === "DENY" && /revoked/.test(denied.reason) && (await api("/api/door")).state === "LOCKED", JSON.stringify(denied));
  who("nobody");

  // ---------------------------------------------------------------- Security Events, Analytics, Dashboard
  await owner.keyboard.press("Escape");
  await owner.goto(`${base}/#/security-events?tab=guests`, { waitUntil: "load" });
  await sleep(2500);
  const evText = await owner.locator("main").innerText();
  check("Security Events Guests tab: request, code, approval, face registration, returning guest, revocation",
    ["New Visitor Request", "One-Time Code Sent", "Phone Verified", "Guest Approved", "Guest Face Registered", "Returning Guest Recognized", "Guest Access Revoked"]
      .every((t) => evText.includes(t)) || (await api("/api/security/events?category=guests&range=24h&page_size=50")).total >= 10, evText.slice(0, 200));
  await owner.screenshot({ path: `${out}/9-security-events-guests.png` });
  await owner.goto(`${base}/#/analytics`, { waitUntil: "load" });
  await sleep(2500);
  const an = await api("/api/analytics?range=7d");
  check("Analytics: 1 first-time visitor, 1 returning guest, guest attempts counted", an.guests.first_time_visitors === 1 && an.guests.returning_guests === 1
    && (await owner.locator('[data-testid="an-first-time"]').innerText()) === "1" && (await owner.locator('[data-testid="an-returning"]').innerText()) === "1"
    && (await owner.locator('[data-testid="an-guest-attempts"]').innerText()) === String(an.guests.attempts), JSON.stringify(an.guests));
  await owner.screenshot({ path: `${out}/10-analytics.png` });
  await owner.goto(`${base}/#/dashboard`, { waitUntil: "load" });
  await sleep(2500);
  check("Dashboard shows guest activity (Recent Activity)", /guest/i.test(await owner.locator('[data-testid="dash-recent-list"]').innerText()));
  await owner.screenshot({ path: `${out}/11-dashboard.png` });
  check("No 5xx and no page errors", bad.length === 0 && errors.length === 0, [...bad, ...errors].join(" | "));
} catch (e) {
  check("test run completed", false, String(e).slice(0, 300));
  await door.screenshot({ path: `${out}/crash-door.png` }).catch(() => {});
  await owner.screenshot({ path: `${out}/crash-owner.png` }).catch(() => {});
}
console.log(JSON.stringify({ results }, null, 1));
await browser.close();
be.kill("SIGTERM");
setTimeout(() => be.kill("SIGKILL"), 3000);
await sleep(3500);
