/**
 * WhatsApp alerts (own account as a linked device), SMS backup and the approval links, end to end in Chrome against the
 * real backend and the real WhatsApp bridge process (Node.js) with TEST DOUBLES: the bridge's fake whatsapp-web.js
 * client (nothing reaches WhatsApp), a face analyzer the test controls, and a local TextBee fake.
 * See backend/tests/ui_whatsapp_server.py. Real linking and real delivery can only be checked on a real phone.
 *
 *   node scripts/whatsapp-test.mjs <outDir> [port]
 *
 * A Settings: Connect -> QR code -> scanned -> Connected as the linked number
 * B your phone, SMS backup set-up, WhatsApp test and SMS test (Submitted, never claimed delivered)
 * C unknown visitor -> one WhatsApp with the photo and two links, no SMS (WhatsApp works); Sent / Delivered only when WhatsApp says so
 * D phone through the tunnel: the link asks for the admin token, shows photo and details, Approve -> AccessEngine -> door open
 * E Reject link -> door stays closed      F expired link      G reused link      H forged link      I wrong token
 * L backend restart: still linked, no new QR code      K Disconnect: unlinked; the alert goes by the SMS backup instead
 */
import { createRequire } from "node:module";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [out = "screenshots/whatsapp", port = "8793"] = process.argv.slice(2);
const base = `http://127.0.0.1:${port}`;
const PUBLIC = "https://shs-test-sample.trycloudflare.com";
const TOKEN = "wa-test-admin-token-" + Math.random().toString(36).slice(2, 14);
const here = dirname(fileURLToPath(import.meta.url));
const BE = join(here, "..", "..", "backend");
const DATA = join(out, "data");
rmSync(DATA, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
  console.error(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  [${String(detail).slice(0, 220)}]`}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { "content-type": "application/json", origin: base };
const api = async (p, init) => (await fetch(base + p, init)).json();
const who = (w) => fetch(`${base}/__test__/who`, { method: "POST", headers: H, body: JSON.stringify({ who: w }) });
const wa = (cmd) => fetch(`${base}/__test__/wa`, { method: "POST", headers: H, body: JSON.stringify(cmd) });
const lines = (p) => (existsSync(p) ? readFileSync(p, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const smsBox = () => lines(join(DATA, "outbox.jsonl"));
const waBox = () => lines(join(DATA, "whatsapp-session", "fake-outbox.jsonl"));
const waitFor = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await fn(); if (v) return v; } catch { /* retry */ } await sleep(300); } return null; };

let server;
const startServer = async () => {
  server = spawn("python3", ["tests/ui_whatsapp_server.py", DATA, port, TOKEN], { cwd: BE, stdio: ["ignore", "inherit", "inherit"] });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(base + "/api/health")).ok) return; } catch { /* starting */ }
    await sleep(250);
  }
};
const stopServer = async () => {
  server.kill("SIGTERM");
  for (let i = 0; i < 60 && server.exitCode === null; i++) await sleep(250);
};
await startServer();

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-zygote", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["camera"] });
// what the laptop says aloud (headless Chromium has no audio): the same speechSynthesis API, the text is kept in window.__spoken
await ctx.addInitScript(() => {
  window.__spoken = [];
  const fake = { speaking: false, pending: false, speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 300); },
    cancel() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
});
const SAY = {
  waiting: "Please wait. Your access is waiting for admin approval.",
  approved: "The admin has approved your access. The door is open. Please enter.",
  rejected: "Your access has been denied by the admin. Entry is not permitted.",
};
const errors = [];
const watch = (p) => p.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
const st = await ctx.newPage();
watch(st);
st.on("dialog", (d) => d.accept());
const tid = (p, id) => p.locator(`[data-testid="${id}"]`);
const toasts = async () => (await st.locator(".am-toast").allInnerTexts()).join(" ");
// the phone: every request carries Cloudflare's headers, like a request that came through the quick tunnel
const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  extraHTTPHeaders: { "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "203.0.113.7" } });
const phone = await phoneCtx.newPage();
watch(phone);
const local = (url) => url.replace(PUBLIC, base);
const linksOf = (m) => {
  const t = m.caption ?? m.text ?? "";
  const get = (k) => (new RegExp(`^${k} ACCESS: (\\S+)$`, "m").exec(t) ?? [])[1];
  return { approve: get("APPROVE"), reject: get("REJECT") };
};
const visitorAlert = async (n) => waitFor(() => waBox().filter((m) => m.media).length >= n && waBox().filter((m) => m.media)[n - 1], 20000);
const status = () => tid(phone, "approval-status").getAttribute("data-state").catch(() => null);

let live;
try {
  // ---------------- A: link WhatsApp by QR code
  await st.goto(`${base}/#/settings`, { waitUntil: "load" });
  await sleep(2500);
  await tid(st, "st-advanced-toggle").click();
  await sleep(1200);
  check("A: WhatsApp starts as not connected", (await tid(st, "st-wa-state").getAttribute("data-state")) === "off", await tid(st, "st-wa-state").innerText());
  await tid(st, "st-wa-connect").click();
  const qr = await waitFor(async () => (await tid(st, "st-wa-qr").locator("img").isVisible()) && tid(st, "st-wa-qr"), 15000);
  check("A: Connect shows a QR code with the linking steps", !!qr && /Linked devices/.test(await tid(st, "st-wa-qr").innerText()));
  await tid(st, "st-wa").screenshot({ path: `${out}/A-qr.png` });
  await wa({ scan: true, me: "919900011122" });
  const ready = await waitFor(async () => (await tid(st, "st-wa-state").getAttribute("data-state")) === "ready", 10000);
  const stText = await tid(st, "st-wa-state").innerText();
  check("A: after scanning: Connected, the linked number partly hidden", !!ready && /Connected as .*22/.test(stText) && !stText.includes("9900011122"), stText);
  check("A: the QR code is gone once linked", !(await tid(st, "st-wa-qr").count()));
  await tid(st, "st-wa").screenshot({ path: `${out}/A-connected.png` });

  // ---------------- B: phone number, SMS backup, tests
  await st.locator("#st-n-name").fill("Asha");
  await st.locator("#st-n-phone").fill("9812345678");
  await tid(st, "st-n-save").click();
  await waitFor(async () => /saved/i.test(await toasts()), 6000);
  await tid(st, "st-c-textbee_api_key").fill("tbk_test_421337AbCdEfGhIjKlMnOpQr1");
  await tid(st, "st-c-textbee_device_id").fill("6650f1a2d6fc05ab12cd34ef");
  await tid(st, "st-c-save").click();
  const smsReady = await waitFor(async () => /Set up, not tested yet/.test(await tid(st, "st-c-state").innerText()), 8000);
  check("B: SMS backup saved (the API key is never shown again)", !!smsReady && (await tid(st, "st-c-textbee_api_key").inputValue()) === ""
    && /\(saved\)/.test(await st.locator('label[for="st-c-textbee_api_key"]').innerText())
    && !(await st.content()).includes("tbk_test_421337AbCdEfGhIjKlMnOpQr1"), await tid(st, "st-c-state").innerText());
  await tid(st, "st-c-check-textbee").click();
  const tbCheck = await waitFor(async () => /Device: OK: Connected/.test(await tid(st, "st-c-textbee-check").innerText()), 8000);
  check("B: Check TextBee shows the phone status (nothing sent)", !!tbCheck && smsBox().length === 0, await tid(st, "st-c-textbee-check").innerText().catch(() => ""));
  const n0 = waBox().length;
  await tid(st, "st-wa-test").click();
  const waTest = await waitFor(async () => /accepted by WhatsApp Web/.test(await tid(st, "st-wa-msg").innerText()), 10000);
  const tmsg = waBox()[n0];
  check("B: WhatsApp test: accepted, not claimed delivered, sent to your number", !!waTest && !!tmsg && tmsg.to === "919812345678@c.us" && /test message/.test(tmsg.text)
    && /not confirmed as delivered/.test(await tid(st, "st-wa-msg").innerText()), JSON.stringify(tmsg));
  const s0 = smsBox().length;
  await tid(st, "st-c-test-sms").click();
  const smsTest = await waitFor(async () => /accepted by TextBee/.test(await tid(st, "st-c-sms-test").innerText()), 10000);
  check("B: SMS test accepted by TextBee (local fake), not claimed delivered", !!smsTest && smsBox().length === s0 + 1 && smsBox()[s0].to === "+919812345678"
    && /not confirmed as delivered/.test(await tid(st, "st-c-sms-test").innerText()));
  await tid(st, "st-connect").screenshot({ path: `${out}/B-services.png` });
  const n = await api("/api/notifications/config");
  check("B: the status line says connected", n.status.ready && n.status.whatsapp_state === "ok" && n.status.sms_state === "ok", JSON.stringify(n.status));

  // ---------------- C: unknown visitor -> WhatsApp with photo and links (WhatsApp works: no SMS)
  live = await ctx.newPage();
  watch(live);
  await live.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
  await live.mouse.click(5, 5); // a click on the page: Chrome then allows speech
  await sleep(3000);
  const spoken = () => live.evaluate(() => window.__spoken.slice());
  const doorTitle = () => live.locator('[data-testid="door-title"]').first().innerText().catch(() => "");
  const doorDetail = () => live.locator('[data-testid="door-detail"]').first().innerText().catch(() => "");
  const smsBefore = smsBox().length;
  await who("stranger");
  const m1 = await visitorAlert(1);
  const cap = m1?.caption ?? "";
  check("C: WhatsApp alert has the real photo attached (JPEG from the camera)", !!m1 && m1.media.mime === "image/jpeg" && m1.media.bytes > 2000 && m1.to === "919812345678@c.us", JSON.stringify(m1?.media));
  check("C: WhatsApp text: alert, visitor, date, time, status and both links",
    ["SMART HOME SECURITY ALERT", "An unknown visitor has been detected.", "Please review the attached photograph.", "Visitor: Unknown", "Date: ", "Time: ",
      "Status: Waiting for administrator approval."].every((x) => cap.includes(x)) && /Request ID: #\d+/.test(cap)
    && linksOf(m1).approve?.startsWith(`${PUBLIC}/#/approval/`) && /\.r\.[0-9a-f]{40}$/.test(linksOf(m1).reject ?? "") && /\.a\.[0-9a-f]{40}$/.test(linksOf(m1).approve ?? ""), cap);
  check("C: the laptop says the visitor must wait; the door shows WAITING FOR APPROVAL", !!(await waitFor(async () => (await spoken()).includes(SAY.waiting), 6000))
    && /WAITING FOR APPROVAL/.test(await doorTitle()), JSON.stringify(await spoken()));
  await sleep(5000); // the visitor stays in front of the camera
  check("C: WhatsApp works, so no SMS backup; no duplicate alerts while the visitor waits", waBox().filter((m) => m.media).length === 1
    && smsBox().slice(smsBefore).length === 0, JSON.stringify(smsBox().slice(smsBefore)));
  const histOf = async (sid) => (await api("/api/notifications/history")).items.find((h) => h.channel === "whatsapp" && h.event_type === "access_decision");
  check("C: WhatsApp alert is Submitted until WhatsApp reports more", (await histOf())?.status === "submitted");
  await wa({ ack: [m1.id, 1] });
  check("C: one grey tick -> Sent", !!(await waitFor(async () => (await histOf())?.status === "sent", 12000)));
  await wa({ ack: [m1.id, 2] });
  check("C: two ticks -> Delivered (reported by WhatsApp)", !!(await waitFor(async () => (await histOf())?.label === "Delivered (reported by WhatsApp)", 12000)));

  // ---------------- D: approve from the phone
  await phone.goto(local(linksOf(m1).approve), { waitUntil: "load" });
  const asked = await waitFor(() => phone.locator("#am-token").isVisible(), 8000);
  check("D: through the tunnel the link asks for the admin token first", !!asked && (await api("/api/door")).state === "LOCKED");
  await phone.screenshot({ path: `${out}/D-token.png` });
  await phone.locator("#am-token").fill(TOKEN);
  await phone.locator("#am-token").press("Enter");
  await waitFor(async () => (await status()) === "pending", 8000);
  const img = await waitFor(() => phone.locator('[data-testid="approval-page"] img').evaluate((e) => e.complete && e.naturalWidth > 0), 8000);
  const det = await tid(phone, "approval-details").innerText().catch(() => "");
  check("D: approval page shows the photo, Visitor Unknown, date, time and waiting status", !!img && /Visitor\s+Unknown/.test(det) && /Waiting for administrator approval/.test(det), det);
  check("D: the Approve link asks to confirm (nothing happens by opening it); it offers no Reject", (await tid(phone, "approval-confirm").getAttribute("data-action")) === "approve"
    && (await api("/api/door")).state === "LOCKED" && (await phone.getByRole("button", { name: /reject/i }).count()) === 0);
  await phone.screenshot({ path: `${out}/D-approval-page.png` });
  await tid(phone, "approval-confirm-yes").click();
  const opened = await waitFor(async () => (await status()) === "ALLOW", 8000);
  const dec = (await api("/api/access/decisions?limit=3")).items[0];
  check("D: Approve -> AccessEngine MANUAL ALLOW -> door unlocked", !!opened && (await api("/api/door")).state === "UNLOCKED"
    && dec.outcome === "ALLOW" && dec.kind === "MANUAL" && dec.actor === "admin (WhatsApp link)"
    && /Approved: the door was unlocked/.test(await tid(phone, "approval-status").innerText()), JSON.stringify(dec).slice(0, 200));
  await phone.screenshot({ path: `${out}/D-approved.png` });
  // the laptop, without a reload: door, status, voice, Security Events
  check("D: Live Monitoring updates by itself: DOOR OPEN, APPROVED BY ADMIN – ACCESS GRANTED · via WhatsApp",
    !!(await waitFor(async () => (await doorTitle()) === "✓ DOOR OPEN" && /APPROVED BY ADMIN – ACCESS GRANTED · via WhatsApp/.test(await doorDetail()), 6000)),
    `${await doorTitle()} / ${await doorDetail()}`);
  check("D: the laptop announces the approval", !!(await waitFor(async () => (await spoken()).includes(SAY.approved), 6000)), JSON.stringify(await spoken()));
  check("D: the approve buttons are gone on the laptop", (await live.locator('[data-testid="door-approve"]').count()) === 0);
  await live.screenshot({ path: `${out}/D-laptop-live.png` });
  const se = await ctx.newPage();
  watch(se);
  await se.goto(`${base}/#/security-events`, { waitUntil: "load" });
  check("D: Security Events lists the approval via WhatsApp", !!(await waitFor(async () => /Approved by the administrator via WhatsApp/.test(await se.locator("main").innerText()), 10000)));
  await se.screenshot({ path: `${out}/D-security-events.png` });
  await se.close();
  await who(null);
  await sleep(7000); // relock, the visitor leaves

  // ---------------- E: reject
  await who("stranger");
  const m2 = await visitorAlert(2);
  check("E: a new visitor request sends a new WhatsApp alert", !!m2 && linksOf(m2).reject && linksOf(m2).reject !== linksOf(m1).reject);
  await phone.goto(local(linksOf(m2).reject), { waitUntil: "load" });
  await waitFor(async () => (await status()) === "pending", 8000);
  check("E: the token is remembered in this tab; Reject asks to confirm", !(await phone.locator("#am-token").isVisible()) && (await tid(phone, "approval-confirm").getAttribute("data-action")) === "reject");
  await tid(phone, "approval-confirm-yes").click();
  const rejected = await waitFor(async () => (await status()) === "DENY", 8000);
  check("E: Reject -> door stays closed", !!rejected && (await api("/api/door")).state === "LOCKED" && /Rejected/.test(await tid(phone, "approval-status").innerText()));
  check("E: Live Monitoring shows REJECTED BY ADMIN – ACCESS DENIED · via WhatsApp by itself",
    !!(await waitFor(async () => /ACCESS DENIED/.test(await doorTitle()) && /REJECTED BY ADMIN – ACCESS DENIED · via WhatsApp/.test(await doorDetail()), 6000)),
    `${await doorTitle()} / ${await doorDetail()}`);
  check("E: the laptop announces the rejection", !!(await waitFor(async () => (await spoken()).includes(SAY.rejected), 6000)), JSON.stringify(await spoken()));
  const rejectedAgain = await fetch(`${base}/api/approvals/${linksOf(m2).approve.split("/#/approval/")[1].split("?")[0]}`, { method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}`, "cf-connecting-ip": "203.0.113.7" }, body: JSON.stringify({ action: "approve" }) });
  check("E: a rejected visitor cannot be approved later with the same message's Approve link", rejectedAgain.status === 409 && (await api("/api/door")).state === "LOCKED");
  await phone.screenshot({ path: `${out}/E-rejected.png` });
  await who(null);
  await sleep(4000);

  // ---------------- F: expired link
  await who("stranger");
  const m3 = await visitorAlert(3);
  await who(null);
  await sleep(29000); // the request lasts 25 s in this test (120 s by default)
  await phone.goto(local(linksOf(m3).approve), { waitUntil: "load" });
  const exp = await waitFor(async () => (await tid(phone, "approval-error").getAttribute("data-status")) === "410", 8000);
  check("F: an expired link says so and cannot open the door", !!exp && /expired/i.test(await tid(phone, "approval-error").innerText()) && (await api("/api/door")).state === "LOCKED");
  await phone.screenshot({ path: `${out}/F-expired.png` });

  // ---------------- G: reused link
  await phone.goto(local(linksOf(m1).reject), { waitUntil: "load" });
  await waitFor(async () => (await status()) === "ALLOW", 8000);
  check("G: a used link shows what happened and offers no buttons", (await status()) === "ALLOW" && !(await tid(phone, "approval-confirm").count()) && !(await tid(phone, "approval-approve").count()));
  const reuse = await fetch(`${base}/api/approvals/${linksOf(m1).approve.split("/#/approval/")[1].split("?")[0]}`, { method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}`, "cf-connecting-ip": "203.0.113.7" }, body: JSON.stringify({ action: "approve" }) });
  check("G: the used link cannot be used again (409)", reuse.status === 409);
  await phone.screenshot({ path: `${out}/G-used.png` });

  // ---------------- H: forged link
  const forged = local(linksOf(m2).approve).replace(/\.[0-9a-f]{40}$/, `.${"0".repeat(40)}`);
  await phone.goto(forged, { waitUntil: "load" });
  const bad = await waitFor(async () => (await tid(phone, "approval-error").getAttribute("data-status")) === "404", 8000);
  check("H: a forged link is refused", !!bad && /cannot be used/.test(await tid(phone, "approval-error").innerText()));

  // ---------------- I: wrong token on another phone
  const p2ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "cf-connecting-ip": "203.0.113.8" } });
  const p2 = await p2ctx.newPage();
  watch(p2);
  await who("stranger");
  const m4 = await visitorAlert(4);
  await p2.goto(local(linksOf(m4).approve), { waitUntil: "load" });
  await waitFor(() => p2.locator("#am-token").isVisible(), 8000);
  await p2.locator("#am-token").fill("not-the-token");
  await p2.locator("#am-token").press("Enter");
  await sleep(1500);
  const again = await p2.locator("#am-token").isVisible();
  await p2.getByRole("button", { name: "Cancel" }).click();
  const denied = await waitFor(async () => (await p2.locator('[data-testid="approval-error"]').getAttribute("data-status")) === "401", 6000);
  check("I: a wrong admin token is refused; nothing is shown or opened", again && !!denied && (await api("/api/door")).state === "LOCKED"
    && !(await p2.locator('[data-testid="approval-page"] img').count()));
  await p2ctx.close();
  // m4 is answered in the app (Live Monitoring), so a later press on its link says so
  await who(null);
  const holds = (await api("/api/access/decisions?pending_holds=true&limit=10")).items;
  for (const h of holds) {
    const t = JSON.parse(execFileSync("python3", ["tests/issue_approval_links.py", DATA, join(DATA, "wa.db"), String(h.id), "25"], { cwd: BE }).toString()).reject;
    await fetch(`${base}/api/approvals/${t}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}` }, body: JSON.stringify({ action: "reject" }) });
  }
  await sleep(3000);

  // ---------------- L: restart keeps the link
  await live.close();
  await stopServer();
  await startServer();
  await st.reload({ waitUntil: "load" });
  await sleep(2000);
  await tid(st, "st-advanced-toggle").click();
  const back = await waitFor(async () => (await tid(st, "st-wa-state").getAttribute("data-state")) === "ready", 20000);
  check("L: after a backend restart WhatsApp reconnects with the saved session (no new QR code)", !!back && !(await tid(st, "st-wa-qr").count()));

  // ---------------- K: disconnect; the SMS backup still goes
  await tid(st, "st-wa-disconnect").click();
  const offK = await waitFor(async () => (await tid(st, "st-wa-state").getAttribute("data-state")) === "off", 15000);
  check("K: Disconnect unlinks and deletes the session", !!offK && !existsSync(join(DATA, "whatsapp-session")));
  await tid(st, "st-wa").screenshot({ path: `${out}/K-disconnected.png` });
  live = await ctx.newPage();
  watch(live);
  await live.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
  await sleep(3000);
  await sleep(31000); // AccessEngine opens no new request for a visitor who was answered in the last 30 s
  const sK = smsBox().length;
  const jobsBefore = (await api("/api/notifications/history")).items.length;
  await who("stranger");
  const smsK = await waitFor(() => smsBox().slice(sK).find((x) => /Unknown visitor detected/.test(x.text)), 20000);
  await waitFor(async () => (await api("/api/notifications/history")).items.length >= jobsBefore + 2, 10000);
  const hK = (await api("/api/notifications/history")).items.filter((h) => h.event_type === "access_decision").slice(0, 2);
  check("K: WhatsApp unlinked -> the alert goes by the SMS backup, with the approval link; WhatsApp says why", !!smsK
    && /\/#\/approval\//.test(smsK.text) && hK.some((h) => h.channel === "whatsapp" && (h.status === "skipped" || /not configured/.test(h.error ?? ""))),
    JSON.stringify(hK.map((h) => [h.channel, h.status, h.error])));
  // no local fallback: the visitor waits (door closed) for the administrator's answer by link
  await live.bringToFront();
  await sleep(3000);
  check("K: with WhatsApp unlinked there is no local Approve / Reject; the request waits and the door stays closed",
    (await live.locator('[data-testid="door-approve"], [data-testid="door-reject"]').count()) === 0
    && /WAITING FOR ADMIN APPROVAL VIA WHATSAPP/.test(await live.locator('[data-testid="door-waiting"]').innerText().catch(() => ""))
    && (await api("/api/door")).state === "LOCKED" && (await api("/api/access/decisions?pending_holds=true&limit=5")).items.length === 1);
  await who(null);
  check("No page errors", errors.length === 0, errors.join(" | "));
} catch (e) {
  check("test run completed", false, String(e).slice(0, 300));
} finally {
  await browser.close();
  if (server.exitCode === null) await stopServer();
}
console.log(JSON.stringify({ results }, null, 1));
console.error(`whatsapp: PASS ${results.filter((r) => r.result === "PASS").length} / ${results.length}`);
