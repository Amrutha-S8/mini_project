/**
 * Sidebar navigation test (headless Chromium): clicks real sidebar links and checks what is rendered.
 *
 * Usage: node scripts/nav-test.mjs <startUrl> <outDir> <label>
 * Steps: open start URL -> click "Live Monitoring" -> click "Dashboard" -> click "Live Monitoring" -> reload.
 * After each step it records the URL hash, the active sidebar item, which page is in the DOM, and a screenshot.
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [url, out = "screenshots", label = "nav"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-crash-reporter", "--no-zygote"],
});
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));

const state = () =>
  page.evaluate(() => ({
    url: location.href.replace(/^.*\/\/[^/]*/, ""),
    activeNav: document.querySelector('nav a[aria-current="page"]')?.textContent?.trim() ?? null,
    heading: document.querySelector("main")?.getAttribute("aria-label") ?? null,
    hasCameraCard: !!document.querySelector('[aria-label="Front door camera"]'),
    hasDashboardCards: !!document.querySelector(".left-col"),
    hasPlaceholder: /coming|placeholder|not built/i.test(document.querySelector("main")?.textContent ?? ""),
  }));

const steps = [];
const record = async (name) => {
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${label}-${steps.length + 1}-${name}.png` });
  steps.push({ step: name, ...(await state()) });
};
const click = (text) => page.locator("nav a", { hasText: text }).first().click();

await page.goto(url, { waitUntil: "load" });
await record("start");
await click("Live Monitoring");
await record("click-live");
await click("Dashboard");
await record("click-dashboard");
await click("Live Monitoring");
await record("click-live-again");
await page.reload({ waitUntil: "load" });
await record("reload");

console.log(JSON.stringify({ url, steps, errors }, null, 1));
await browser.close();
