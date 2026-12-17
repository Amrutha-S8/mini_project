/**
 * Browser regressions for the code-quality audit (real backend in strict token mode, Chromium fake camera).
 * 1. Cancelled token prompt must not reopen on every background poll.
 * 2. Start + Refresh while the camera is starting must not leave a camera stream running after Stop.
 * Usage: node scripts/audit-test.mjs <baseUrl>      (env SHS_TEST_TOKEN)
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--no-zygote", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const [base] = process.argv.slice(2);
const TOKEN = process.env.SHS_TEST_TOKEN;
const results = [];
const check = (name, ok, detail = "") => results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 200) });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["camera"] });
// count every camera track the page opens, and whether it was stopped
await ctx.addInitScript(() => {
  window.__tracks = [];
  const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => {
    await new Promise((r) => setTimeout(r, 600)); // a slow camera, like a permission prompt
    const s = await orig(c);
    s.getTracks().forEach((t) => window.__tracks.push(t));
    return s;
  };
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
const dialogs = () => page.locator("#am-token").count();

// 1. strict mode: cancel the prompt, then wait through two Settings polls (5 s each)
await page.goto(base + "/#/settings", { waitUntil: "load" });
await page.waitForTimeout(2000);
check("Token prompt shown in strict mode", (await dialogs()) === 1);
await page.getByRole("button", { name: "Cancel" }).click();
await page.waitForTimeout(11000);
check("Cancelled prompt does not reopen on background polls", (await dialogs()) === 0, `${await dialogs()} dialog(s) open`);
// an explicit action still asks, and the token then works for reads
if ((await dialogs()) === 0) {
  await page.locator('[data-testid="st-advanced-toggle"]').click(); // the token button is in Advanced Settings
  await page.waitForTimeout(800);
  if ((await dialogs()) === 0) { // opening Advanced (an explicit action) may already ask
    const btn = page.getByRole("button", { name: "Enter token…" });
    const enabled = await btn.isEnabled();
    check("Enter token… is enabled while reads are blocked", enabled);
    if (enabled) await btn.click();
    await page.waitForTimeout(500);
  }
}
check("Explicit action still asks for the token", (await dialogs()) === 1);
if ((await dialogs()) === 1) {
  await page.locator("#am-token").fill(TOKEN);
  await page.getByRole("button", { name: "Continue" }).click();
} else await page.evaluate((t) => sessionStorage.setItem("shs-admin-token", t), TOKEN);
await page.waitForTimeout(2500);
await page.locator('[data-testid="st-relock-seconds"]').waitFor({ timeout: 8000 }).catch(() => {});
check("Settings loads after the token", (await page.locator('[data-testid="st-basis"]').count()) === 0 && (await page.locator('[data-testid="st-relock-seconds"]').count()) === 1);

// a control that should be usable at this step: record a FAIL (not a crash) when it is disabled
const press = async (name, step) => {
  const b = page.getByRole("button", { name, exact: true });
  const ok = await b.isEnabled();
  check(`${name} is usable ${step}`, ok, ok ? "" : `${name} disabled; live tracks: ${await page.evaluate(() => window.__tracks.filter((t) => t.readyState === "live").length)}`);
  if (ok) await b.click();
};

// 2. camera: the page starts the camera on open; Refresh while it is starting, then Stop
await page.locator("nav a", { hasText: "Live Monitoring" }).click();
await page.waitForTimeout(150);
const refresh = page.getByRole("button", { name: "Refresh" });
check("Refresh is disabled while the camera is starting", await refresh.isDisabled());
await refresh.click({ force: true }).catch(() => {});
await page.waitForTimeout(2500);
await press("Stop", "after Refresh during start");
await page.waitForTimeout(800);
const live = await page.evaluate(() => window.__tracks.filter((t) => t.readyState === "live").length);
const opened = await page.evaluate(() => window.__tracks.length);
check("No camera stream left running after Stop", live === 0, `${live} of ${opened} track(s) still live`);
// 3. leave the page while the camera is still starting (Stop is disabled until it is live)
await press("Start", "after Stop");
await page.waitForTimeout(1500);
await page.locator("nav a", { hasText: "Dashboard" }).click();
await page.waitForTimeout(1500);
check("Leaving the page turns a live camera off", await page.evaluate(() => window.__tracks.every((t) => t.readyState !== "live")));
await page.locator("nav a", { hasText: "Live Monitoring" }).click();
await page.waitForTimeout(100);
await page.locator("nav a", { hasText: "Dashboard" }).click(); // before getUserMedia resolves (600 ms)
await page.waitForTimeout(1500);
const live2 = await page.evaluate(() => window.__tracks.filter((t) => t.readyState === "live").length);
check("Leaving the page while the camera is starting leaves no stream running", live2 === 0, `${live2} still live`);
check("No page errors", errors.length === 0, errors.join(" | "));
console.log(JSON.stringify({ results }, null, 1));
await browser.close();
