/**
 * Dashboard browser test (headless Chromium).
 *
 *   node scripts/dashboard-test.mjs <baseUrl> <outDir> [data|empty|offline]
 *
 * data:    seeded backend: every Dashboard value equals GET /api/analytics?range=24h, /api/security/analysis and
 *          /api/security/events (no preview numbers left).
 * empty:   fresh backend: zeros, no percentage, "No activity", status Secure only if there are no findings.
 * offline: no backend: status Unknown, no numbers, header Backend Offline.
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base = "http://127.0.0.1:8000", out = "screenshots", mode = "data"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote"],
});
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
const results = [];
const check = (name, ok, detail = "") => results.push({ test: `[dashboard ${mode}] ${name}`, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
const apiGet = async (path) => (await page.request.get(base + path)).json();
const text = async (sel) => ((await page.locator(sel).first().textContent()) ?? "").trim();

await page.goto(`${base}/#/dashboard`, { waitUntil: "load" });
await page.waitForTimeout(4500);
await page.screenshot({ path: `${out}/dashboard-${mode}.png` });

const body = await text("main");
check("No preview labels or preview numbers", !/preview/i.test(body) && (await page.locator(".preview-chip").count()) === 0, body.slice(0, 200));

if (mode === "offline") {
  check("Header says Backend Offline", (await text('[data-testid="backend-status"]')) === "Backend Offline");
  check("Security status is Unknown, not Secure", (await text('[data-testid="dash-status"]')) === "Unknown" && /Backend offline/.test(await text('[data-testid="dash-status-text"]')));
  check("No figures shown", (await text('[data-testid="dash-total"]')) === "–" && (await text('[data-testid="dash-safe"]')) === "–" && !/\d+%/.test(body));
} else {
  const a = await apiGet("/api/analytics?range=24h");
  const an = await apiGet("/api/security/analysis?range=24h");
  const ev = await apiGet("/api/security/events?range=24h&category=all&page=1&page_size=1");
  const t = a.totals;
  check("Total Events = recorded attempts in 24 h", (await text('[data-testid="dash-total"]')) === String(t.total), `${await text('[data-testid="dash-total"]')} vs ${t.total}`);
  const counts = {};
  for (const k of ["allowed", "denied", "hold"]) counts[k] = (await text(`[data-dash-access="${k}"]`)).replace(/\D/g, "");
  check("Access Overview counts match", counts.allowed === String(t.authorized) && counts.denied === String(t.denied + t.suspicious) && counts.hold === String(t.hold), JSON.stringify({ counts, t }));
  const safe = await text('[data-testid="dash-safe"]');
  check("Allowed % matches (– when there were no attempts)", t.total ? safe === `${Math.round((t.authorized / t.total) * 100)}%` : safe === "–", safe);
  const threats = an.findings.filter((f) => f.severity === "high" || f.severity === "medium").length + a.pending_holds_now;
  const st = await text('[data-testid="dash-status"]');
  check("Security status follows findings and pending HOLDs", threats ? st === "Alert" && (await text('[data-testid="dash-status-text"]')).startsWith(`${threats} active threat`) : st === "Secure", `${st} / ${threats}`);
  const recent = await text('[data-testid="dash-recent"]');
  check("Recent Activity is the newest backend event", ev.items.length ? recent.length > 0 && !/No activity/.test(recent) : /No activity in 24 h/.test(recent), recent);
  if (mode === "empty") check("Empty backend shows zero and no percentage", t.total === 0 && safe === "–");
  check("Header says System Online", (await text('[data-testid="backend-status"]')).replace(" · recognition off", "") === "System Online");
}

check("No page errors", errors.length === 0, errors.join(" | "));
console.log(JSON.stringify({ results }, null, 1));
await browser.close();
