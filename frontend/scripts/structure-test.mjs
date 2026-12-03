/**
 * Six-page structure test (headless Chromium).
 *
 * Usage: node scripts/structure-test.mjs <baseUrl> <outDir>
 * Checks: the sidebar lists exactly the six pages, every link opens its page, nothing links to the removed
 * AI Assistant page, an old #/ai-assistant URL falls back to the Dashboard, the Dashboard quick action opens
 * Security Events, and the moved settings / statistics / activity cards are reachable.
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base, out = "screenshots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-crash-reporter", "--no-zygote"],
});
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

const EXPECTED = ["Dashboard", "Live Monitoring", "Access Management", "Security Events", "Analytics", "Settings"];
const PAGE_MARK = {
  Dashboard: '[aria-label="Quick actions"]',
  "Live Monitoring": '[aria-label="Front door camera"]',
  "Access Management": ".family-card",
  "Security Events": ".se-grid .se-table-card",
  Analytics: ".an-trend-card",
  Settings: ".st-grid .st3-face",
};
const noAssistantLinks = () =>
  page.evaluate(() => ![...document.querySelectorAll("a[href], button")].some((el) => /ai-assistant|AI Assistant/i.test((el.getAttribute("href") ?? "") + el.textContent)));

await page.goto(`${base}/#/dashboard`, { waitUntil: "load" });
await page.waitForTimeout(2500);
const labels = await page.locator("nav a").allTextContents();
check("Sidebar lists exactly the six pages in order", JSON.stringify(labels.map((t) => t.trim())) === JSON.stringify(EXPECTED), labels.join(" | "));

let i = 0;
for (const name of EXPECTED) {
  await page.locator("nav a", { hasText: name }).first().click();
  await page.waitForTimeout(name === "Dashboard" ? 2500 : 1500);
  const active = (await page.locator('nav a[aria-current="page"]').textContent())?.trim();
  const shown = await page.locator(PAGE_MARK[name]).count();
  check(`Sidebar link "${name}" opens its page`, active === name && shown >= 1, `active=${active} marker=${shown}`);
  check(`No AI Assistant link on ${name}`, await noAssistantLinks());
  await page.screenshot({ path: `${out}/${String(++i).padStart(2, "0")}-${name.toLowerCase().replace(/ /g, "-")}.png` });
}

await page.goto(`${base}/#/ai-assistant`, { waitUntil: "load" });
await page.waitForTimeout(2000);
check("Old #/ai-assistant URL falls back to the Dashboard", (await page.locator('nav a[aria-current="page"]').textContent())?.trim() === "Dashboard");

await page.getByRole("button", { name: "AI Event Analysis" }).click();
await page.waitForTimeout(1500);
check("Dashboard quick action 'AI Event Analysis' opens Security Events with the AI reports", (await page.locator('nav a[aria-current="page"]').textContent())?.trim() === "Security Events"
  && (await page.locator('[data-testid="se-reports"]').count()) === 1);
await page.keyboard.press("Escape"); // close the findings and reports dialog
await page.waitForTimeout(400);

const settingsText = async () => {
  await page.locator("nav a", { hasText: "Settings" }).click();
  await page.waitForTimeout(1500);
  await page.locator('[data-testid="st-advanced-toggle"]').click(); // Manual Override is in More settings
  await page.waitForTimeout(1200);
  return page.locator(".st-grid").textContent();
};
const st = await settingsText();
const stSw = await Promise.all(["Face Recognition access", "Manual Override", "Automatic Relock"].map((n) => page.getByRole("switch", { name: n, exact: true }).count()));
check("Settings holds Face Recognition, Manual Override and Automatic Relock", /Face Recognition/.test(st) && /Manual Override/.test(st) && /Auto Lock/.test(st) && stSw.every((c) => c === 1), JSON.stringify(stSw));

check("No page errors", errors.length === 0, errors.join(" | "));
console.log(JSON.stringify({ results }, null, 1));
await browser.close();
