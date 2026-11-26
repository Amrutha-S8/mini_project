/**
 * Opens the dashboard in headless Chromium and saves a full screenshot plus a time-lapse of the
 * 3D scanner (the same region captured several times, ~1.5 s apart) to show the animation.
 * Usage: node scripts/capture.mjs [url] [outDir]
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const url = process.argv[2] ?? "http://127.0.0.1:5173/";
const out = process.argv[3] ?? "screenshots";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-crash-reporter", "--no-zygote"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForFunction(() => document.querySelector("[data-holo-status]")?.getAttribute("data-holo-status") === "ready", null, { timeout: 60000 });
await page.waitForTimeout(15000);
await page.screenshot({ path: `${out}/dashboard-live.png` });
const states = [];
for (let i = 1; i <= 4; i++) {
  states.push(await page.evaluate(() => window.__holoDebug()));
  await page.screenshot({ path: `${out}/scanner-frame-${i}.png`, clip: { x: 770, y: 40, width: 680, height: 820 } });
  await page.waitForTimeout(1500);
}
console.log(JSON.stringify(states.map((s) => ({ headRotationY: s.headRotationY, scanY: s.scanY, ring0: s.ringAngles[0], platform0: s.platformAngles[0] }))));
await browser.close();
