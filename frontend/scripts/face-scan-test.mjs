/**
 * Browser test for the guided multi-angle face scan (Chromium fake camera).
 *   double:   backend = tests/ui_scan_double_server.py (TEST DOUBLE head that turns front/left/right/up/down)
 *   novision: the real backend without face models: the scan must say it cannot run, nothing is saved
 * Usage: node scripts/face-scan-test.mjs <baseUrl> <outDir> <mode>
 */
import { createRequire } from "node:module";
import { appendFileSync, mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base, out, mode] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--no-zygote", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, permissions: ["camera"] });
await ctx.addInitScript(() => {
  window.__tracks = [];
  const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => {
    const s = await orig(c);
    s.getTracks().forEach((t) => window.__tracks.push(t));
    return s;
  };
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
const scanLog = [];
const t0 = Date.now();
page.on("response", async (r) => {
  if (!r.url().includes("/api/enroll/scan-check")) return;
  const body = await r.json().catch(() => null);
  const target = new URLSearchParams(r.request().postData()?.match(/name="target"\r\n\r\n(\w+)/)?.[1] ? "" : "").get("x");
  const pd = r.request().postDataBuffer()?.toString("latin1") ?? "";
  const field = (n) => pd.match(new RegExp(`name="${n}"\\r\\n\\r\\n([^\\r]*)`))?.[1];
  const entry = `${((Date.now() - t0) / 1000).toFixed(1)} ${r.status()} target=${field("target")} fp=${field("front_pitch")} -> ${body?.pose} ok=${body?.ok} yaw=${body?.yaw} pitch=${body?.pitch} ${body?.hint}`;
  scanLog.push(entry);
  if (process.env.SCAN_LOG) appendFileSync(`${out}/scan-log.txt`, entry + "\n");
  void target;
});
const results = [];
const check = (name, ok, detail = "") => results.push({ test: `[${mode}] ${name}`, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 240) });
let shot = 0;
const snap = (n) => page.screenshot({ path: `${out}/${mode}-${String(++shot).padStart(2, "0")}-${n}.png` });
const api = async (p) => (await page.request.get(base + p)).json();
const liveTracks = () => page.evaluate(() => window.__tracks.filter((t) => t.readyState === "live").length);
const text = async (sel) => (await page.locator(sel).first().textContent().catch(() => "")) ?? "";
const waitFor = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await page.waitForTimeout(250); } return false; };

await page.goto(`${base}/#/access-management`, { waitUntil: "load" });
await page.waitForTimeout(2000);
await page.getByRole("button", { name: "Add Member" }).click();
await page.locator("#am-name").fill("Amrutha S");
await page.locator("#am-rel").selectOption({ index: 1 });
check("Scan Face button is offered next to Upload and Capture", (await page.getByRole("button", { name: "Scan Face", exact: true }).count()) === 1
  && (await page.getByRole("button", { name: "Upload Photo" }).count()) === 1 && (await page.getByRole("button", { name: "Capture Photo" }).count()) === 1);
await page.getByRole("button", { name: "Scan Face", exact: true }).click();

if (mode === "novision") {
  const shown = await waitFor(async () => (await page.locator('[data-testid="scan-error"]').count()) === 1, 8000);
  const msg = await text('[data-testid="scan-error"]');
  await snap("scan-unavailable");
  check("Without face models the scan says it cannot check angles, and offers the alternatives", shown && /needs face recognition running/.test(msg) && /Upload Photo or Capture Photo/.test(msg), msg);
  check("Register stays disabled while the scan panel is open", await page.getByRole("button", { name: "Register Member" }).isDisabled());
  await page.getByRole("button", { name: "Cancel scan" }).click();
  await page.waitForTimeout(800);
  check("Cancelling turns the camera off", (await liveTracks()) === 0, `${await liveTracks()} live`);
  check("Nothing was saved", (await api("/api/members")).items.length === 0);
} else {
  const started = await waitFor(async () => /1 of 5/.test(await text('[data-testid="scan-hint"]')), 8000);
  check("Scan starts at step 1 of 5 (front)", started && (await page.locator('[data-scan-step="front"][data-state="current"]').count()) === 1, await text('[data-testid="scan-hint"]'));
  check("TEST DOUBLE banner is shown (not real recognition)", await waitFor(async () => (await page.getByText("TEST DOUBLE: not real face recognition").count()) === 1, 4000));
  await snap("scan-front");
  const atLeft = await waitFor(async () => (await page.locator('[data-scan-step="left"][data-state="current"]').count()) === 1, 20000);
  await page.waitForTimeout(400);
  const leftHint = await text('[data-testid="scan-hint"]');
  check("After the front view it asks for the left side, with an arrow", atLeft && /2 of 5/.test(leftHint) && (await page.locator(".am-scan-arrow").count()) === 1, leftHint);
  check("Front view captured and ticked", (await page.locator('[data-scan-step="front"][data-state="done"] img').count()) === 1);
  await snap("scan-left");
  const atUp = await waitFor(async () => (await page.locator('[data-scan-step="up"][data-state="current"]').count()) === 1, 20000);
  await page.waitForTimeout(300);
  await snap("scan-up");
  check("Then right, then up", atUp && (await page.locator('[data-scan-step="right"][data-state="done"]').count()) === 1);
  check("Up and down are marked optional, and Finish now is offered", (await page.locator('[data-scan-step="up"]').innerText()).includes("optional")
    && (await page.locator('[data-testid="scan-finish"]').count()) === 1);
  const finished = await waitFor(async () => /Face scan: front, left, right, up, down captured/.test(await text('[data-testid="photo-kind"]')), 30000);
  check("All five angles captured; the front view becomes the preview", finished && (await page.locator('[data-testid="photo-preview"] img').count()) === 1, await text('[data-testid="photo-kind"]'));
  await page.waitForTimeout(600);
  check("Camera is turned off after the scan", (await liveTracks()) === 0, `${await liveTracks()} live`);
  await snap("scan-done");
  check("Scan checks stored nothing and made no access decision", (await api("/api/members")).items.length === 0
    && (await api("/api/access/decisions")).items.length === 0 && (await api("/api/door")).state === "LOCKED");

  await page.getByRole("button", { name: "Register Member" }).click();
  await page.waitForTimeout(2500);
  const toast = await text(".am-toast");
  const ms = (await api("/api/members")).items;
  check("Register enrols all five angles", ms.length === 1 && ms[0].face_count === 5 && ms[0].enrolled && ms[0].has_photo, JSON.stringify(ms[0] ?? {}));
  check("Toast says enrolled from 5 angles", /enrolled from 5 angles \(front, left, right, up, down\)/.test(toast), toast);
  check("No admin token prompt on this laptop", (await page.locator("#am-token").count()) === 0);
  await snap("registered");

  // rescan from the card menu, then cancel: nothing changes, camera off
  await page.getByRole("button", { name: "Actions for Amrutha S" }).click();
  await page.getByRole("menuitem", { name: /^Edit details/ }).click();
  await page.getByRole("button", { name: "Scan Face", exact: true }).click();
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Cancel scan" }).click();
  await page.waitForTimeout(800);
  check("Cancelling a rescan turns the camera off and keeps the enrolment", (await liveTracks()) === 0 && (await api("/api/members")).items[0].face_count === 5);

  // quick rescan: Finish now after front, left, right (up / down skipped)
  check("Finish now is not offered before front, left and right", (await (async () => {
    await page.getByRole("button", { name: "Scan Face", exact: true }).click();
    await waitFor(async () => /1 of 5/.test(await text('[data-testid="scan-hint"]')), 8000);
    return (await page.locator('[data-testid="scan-finish"]').count()) === 0;
  })()));
  const upAgain = await waitFor(async () => (await page.locator('[data-testid="scan-finish"]').count()) === 1, 20000);
  await page.locator('[data-testid="scan-finish"]').click();
  const quick = await waitFor(async () => /Face scan: front, left, right captured/.test(await text('[data-testid="photo-kind"]')), 10000);
  check("Finish now ends the scan with front, left and right", upAgain && quick, await text('[data-testid="photo-kind"]'));
  await page.waitForTimeout(500);
  check("Camera is turned off after Finish now", (await liveTracks()) === 0, `${await liveTracks()} live`);
  await snap("scan-finish-now");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await page.waitForTimeout(2500);
  const m3 = (await api("/api/members")).items[0];
  check("Saved: enrolled from 3 angles (the old up / down replaced, nothing invented)", m3.face_count === 3 && m3.enrolled, JSON.stringify(m3));
  check("Toast says enrolled from 3 angles", /enrolled from 3 angles \(front, left, right\)/.test(await text(".am-toast")), await text(".am-toast"));
}
check("No page errors", errors.length === 0, errors.join(" | "));
console.log(JSON.stringify({ results, scanLog: process.env.SCAN_LOG ? scanLog : undefined }, null, 1));
await browser.close();
