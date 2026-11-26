/**
 * Browser verification: opens the built dashboard in headless Chromium, checks that WebGL renders
 * the real head mesh, samples the animation state twice and saves screenshots.
 *
 * Usage: node scripts/verify.mjs [url] [outDir]
 * Needs playwright-core (resolved from PLAYWRIGHT_CORE or a normal node_modules install).
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");

const url = process.argv[2] ?? "http://127.0.0.1:5173/";
const out = process.argv[3] ?? "screenshots";
const exe = process.env.CHROME_PATH;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: exe,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--disable-crash-reporter",
    "--no-zygote",
  ],
});

const errors = [];
async function open(viewport, theme = "dark") {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript((t) => localStorage.setItem("shs-theme", t), theme);
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelector("[data-holo-status]")?.getAttribute("data-holo-status") === "ready", null, { timeout: 60000 });
  return page;
}

const page = await open({ width: 1920, height: 1080 });
await page.waitForTimeout(Number(process.env.WAIT ?? 12000));
const a = await page.evaluate(() => window.__holoDebug());
await page.waitForTimeout(1500);
const b = await page.evaluate(() => window.__holoDebug());
await page.screenshot({ path: `${out}/dashboard-1920x1080.png` });
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/dashboard-1920x1080-b.png` });

const layout = await page.evaluate(() => {
  const rect = (sel) => {
    const r = document.querySelector(sel)?.getBoundingClientRect();
    return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null;
  };
  return {
    scroll: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight },
    frame: rect(".app-frame"),
    canvas: rect(".stage canvas"),
    cards: [...document.querySelectorAll("section.glass-card")].map((s) => ({ label: s.getAttribute("aria-label"), ...s.getBoundingClientRect().toJSON() })),
  };
});

// interactions
await page.click('button[aria-label^="Notifications"]');
await page.waitForTimeout(250);
await page.screenshot({ path: `${out}/notifications.png`, clip: { x: 1100, y: 0, width: 820, height: 500 } });
await page.click("text=Mark all as read");
const badgeAfter = await page.locator('button[aria-label^="Notifications"]').getAttribute("aria-label");
await page.keyboard.press("Escape");
await page.click('button[aria-label^="Theme"]');
await page.click('[role="option"] >> text=Light');
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/dashboard-light.png` });
await page.click('button[aria-label^="Theme"]');
await page.click('[role="option"] >> text=Dark');
await page.click("text=View Live Feed");
await page.waitForTimeout(400);
const hashAfterQuick = await page.evaluate(() => location.hash);
const activeNav = await page.locator('nav [aria-current="page"]').innerText();
await page.screenshot({ path: `${out}/placeholder-route.png` });
await page.click('nav >> text=Dashboard');
await page.waitForTimeout(600);
const clock1 = await page.locator("header time").innerText();
await page.waitForTimeout(1100);
const clock2 = await page.locator("header time").innerText();

// other desktop sizes + mobile
const sizes = [
  { width: 1366, height: 768 },
  { width: 1280, height: 1024 },
  { width: 390, height: 844 },
];
const responsive = [];
for (const vp of sizes) {
  const p = await open(vp);
  await p.waitForTimeout(Number(process.env.WAIT ?? 12000));
  responsive.push(await p.evaluate(() => ({ vw: innerWidth, vh: innerHeight, scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth })));
  await p.screenshot({ path: `${out}/dashboard-${vp.width}x${vp.height}.png`, fullPage: vp.width < 900 });
  await p.close();
}

console.log(JSON.stringify({ debugA: a, debugB: b, layout, badgeAfter, hashAfterQuick, activeNav, clock1, clock2, responsive, errors }, null, 2));
await browser.close();
