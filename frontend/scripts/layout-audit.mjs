/**
 * Layout audit (headless Chromium): every page at several browser sizes.
 *
 *   node scripts/layout-audit.mjs <baseUrl> <outDir> [--shots] [--deny-camera]
 *
 * Reports, per page and size:
 *   overflowX   the page scrolls sideways (document or main panel wider than the window)
 *   truncated   visible text cut off with an ellipsis or clipped by its box (text wider/taller than its element)
 *   offscreen   buttons, links, inputs or switches partly outside the window or outside a clipping card
 *   overlaps    two visible buttons/inputs overlapping each other
 * Prints JSON. With --shots also saves a screenshot of every page and size.
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base = "http://127.0.0.1:8000", out = "layout"] = process.argv.slice(2);
const shots = process.argv.includes("--shots");
const deny = process.argv.includes("--deny-camera");
mkdirSync(out, { recursive: true });

const SIZES = (process.env.SIZES ?? "1920x1080,1600x900,1440x900,1366x768,1280x720,1280x1024,1024x768,800x600,768x1024,390x844")
  .split(",").map((s) => s.split("x").map(Number));
const PAGES = (process.env.PAGES ?? "dashboard,live-monitoring,access-management,security-events,analytics,settings").split(",");

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote", "--use-fake-device-for-media-stream",
    ...(deny ? [] : ["--use-fake-ui-for-media-stream"])],
});
const report = [];
for (const [w, h] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, permissions: deny ? [] : ["camera"] });
  const page = await ctx.newPage();
  for (const p of PAGES) {
    await page.goto(`${base}/#/${p}`, { waitUntil: "load" });
    await page.waitForTimeout(p === "dashboard" ? 3500 : p === "live-monitoring" ? 4000 : 2500);
    const r = await page.evaluate(() => {
      const vis = (el) => {
        const s = getComputedStyle(el);
        if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) return false;
        const b = el.getBoundingClientRect();
        return b.width > 0 && b.height > 0;
      };
      const label = (el) => (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 70);
      const root = document.scrollingElement;
      const main = document.querySelector("main");
      const overflowX = root.scrollWidth > window.innerWidth + 1 || (main && main.scrollWidth > main.clientWidth + 1);
      // truncated text: leaf-ish elements whose own text is wider than the box and the box hides overflow
      const truncated = [];
      for (const el of document.querySelectorAll("main *, aside *")) {
        if (!vis(el) || !el.textContent.trim()) continue;
        if ([...el.children].some((c) => c.textContent.trim() === el.textContent.trim())) continue; // report the innermost
        if (el.closest("svg")) continue;
        const s = getComputedStyle(el);
        const hidesX = s.overflowX !== "visible" || s.textOverflow === "ellipsis";
        const clamp = s.webkitLineClamp && s.webkitLineClamp !== "none";
        if ((hidesX && el.scrollWidth > el.clientWidth + 1) || ((clamp || s.overflowY === "hidden") && el.scrollHeight > el.clientHeight + 2 && !el.closest("[class*=overflow-y-auto]"))) {
          if (el.matches(".sr-only")) continue;
          truncated.push({ text: label(el), tag: el.tagName.toLowerCase(), cls: (el.className.baseVal ?? el.className).toString().slice(0, 60) });
        }
      }
      // clipped by an ancestor card that hides overflow (text or controls cut off at the card edge)
      const clipped = [];
      const controls = [...document.querySelectorAll("main button, main a, main input, main select, main [role=switch], aside a")].filter(vis);
      const offscreen = [];
      for (const el of controls) {
        const b = el.getBoundingClientRect();
        if (b.right > window.innerWidth + 1 || b.left < -1) offscreen.push({ el: label(el), why: "outside window horizontally" });
        let a = el.parentElement;
        while (a && a !== document.body) {
          const s = getComputedStyle(a);
          if (s.overflowX !== "visible" || s.overflowY !== "visible") {
            const ab = a.getBoundingClientRect();
            const scrolls = /(auto|scroll)/.test(s.overflowY) || /(auto|scroll)/.test(s.overflowX);
            if (!scrolls && (b.right > ab.right + 1 || b.bottom > ab.bottom + 1 || b.left < ab.left - 1 || b.top < ab.top - 1)) {
              offscreen.push({ el: label(el), why: `clipped by ${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}` });
              break;
            }
            if (scrolls) break;
          }
          a = a.parentElement;
        }
      }
      // text blocks cut at the bottom of a non-scrolling card
      for (const card of document.querySelectorAll("main .glass-card")) {
        if (!vis(card)) continue;
        const cb = card.getBoundingClientRect();
        for (const el of card.querySelectorAll("*")) {
          if (!vis(el) || el.children.length || !el.textContent.trim()) continue;
          const b = el.getBoundingClientRect();
          let scrollAnc = el.parentElement, scrolls = false;
          while (scrollAnc && scrollAnc !== card) {
            if (/(auto|scroll)/.test(getComputedStyle(scrollAnc).overflowY)) { scrolls = true; break; }
            scrollAnc = scrollAnc.parentElement;
          }
          if (!scrolls && (b.bottom > cb.bottom + 1 || b.right > cb.right + 1)) clipped.push({ text: label(el), card: card.getAttribute("aria-label") });
        }
      }
      const overlaps = [];
      for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
        const A = controls[i].getBoundingClientRect(), B = controls[j].getBoundingClientRect();
        if (controls[i].contains(controls[j]) || controls[j].contains(controls[i])) continue;
        const ix = Math.min(A.right, B.right) - Math.max(A.left, B.left), iy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        if (ix > 2 && iy > 2) overlaps.push(`${label(controls[i])} ⟷ ${label(controls[j])}`);
      }
      return { overflowX, truncated, clipped, offscreen, overlaps };
    });
    report.push({ size: `${w}x${h}`, page: p, ...r });
    if (shots) await page.screenshot({ path: `${out}/${p}-${w}x${h}.png`, fullPage: w < 900 || h > w });
  }
  await ctx.close();
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
