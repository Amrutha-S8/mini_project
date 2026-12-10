/**
 * Analytics (Page 5) browser test (headless Chromium).
 *
 *   node scripts/analytics-test.mjs <baseUrl> <outDir> [data|empty|offline]
 *
 * data:    backend with the seeded test database (backend/tests/seed_security_events.py). Every figure on the
 *          page is compared with GET /api/analytics, and the API with GET /api/security/summary.
 * empty:   backend with a fresh database: every card must show its empty state, all counts 0.
 * offline: frontend only, no backend: every card must say the backend is offline, no figures shown.
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base = "http://127.0.0.1:8000", out = "screenshots", mode = "data"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote"],
});
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true })).newPage();
const errors = [];
const writes = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
page.on("request", (r) => r.url().includes("/api/") && r.method() !== "GET" && writes.push(`${r.method()} ${r.url()}`));

const results = [];
const check = (name, ok, detail = "") => results.push({ test: `[${mode}] ${name}`, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
const apiGet = async (path) => (await page.request.get(base + path)).json();
const text = async (sel) => ((await page.locator(sel).first().textContent()) ?? "").trim();
const settle = (ms = 1200) => page.waitForTimeout(ms);
const KEYS = ["total", "authorized", "denied", "suspicious", "hold"];
const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

await page.goto(`${base}/#/analytics`, { waitUntil: "load" });
await settle(2500);

if (mode === "offline") {
  await page.screenshot({ path: `${out}/analytics-offline.png` });
  const states = await page.locator(".an-empty").evaluateAll((xs) => xs.map((x) => x.getAttribute("data-state")));
  check("Every chart card says the backend is offline", states.length === 5 && states.every((s) => s === "offline"), states.join(","));
  const kpis = await page.locator('[data-testid^="an-kpi-"]:not([data-testid$="-sub"])').allTextContents();
  check("No figures are shown", kpis.length === 6 && kpis.every((k) => k.trim() === "–"), kpis.join(" | "));
  check("No percentages anywhere", !/\d+%/.test(await text("main")));
  check("Export is disabled", await page.getByRole("button", { name: "Export CSV" }).isDisabled());
} else if (mode === "empty") {
  await page.screenshot({ path: `${out}/analytics-empty.png` });
  const rep = await apiGet("/api/analytics?range=7d");
  check("Backend has no records", rep.totals.total === 0);
  const states = await page.locator(".an-empty").evaluateAll((xs) => xs.map((x) => x.getAttribute("data-state")));
  check("Every chart card shows its empty state", states.length === 5 && states.every((s) => s === "empty"), states.join(","));
  check("Total shows a real 0", (await text('[data-testid="an-kpi-total"]')) === "0");
  check("No made-up percentage for an empty period", (await text('[data-testid="an-kpi-rate"]')) === "–" && !/\d+%/.test(await text(".an-kpis")));
  check("Empty message names the period", /No access attempts recorded in the last 7 days/.test(await text('[data-testid="an-basis"]')));
} else {
  check("Analytics is highlighted in the sidebar", (await text('nav a[aria-current="page"]')) === "Analytics");
  check("Six sidebar pages", (await page.locator("nav a").count()) === 6);
  for (const [label, rng] of [["7D", "7d"], ["30D", "30d"], ["90D", "90d"], ["Today", "today"], ["All", "all"], ["24H", "24h"], ["7D", "7d"]]) {
    await page.getByRole("radio", { name: label }).click();
    await settle();
    const rep = await apiGet(`/api/analytics?range=${rng}`);
    const t = rep.totals;
    const summary = await apiGet(`/api/security/summary?range=${rng}`);
    check(`${label}: API totals equal the Security Events summary`, KEYS.every((k) => summary[k] === t[k]), JSON.stringify(t));
    check(`${label}: trend, time of day and members each add up to the totals`,
      KEYS.every((k) => sum(rep.trend, k) === t[k] && sum(rep.by_hour, k) === t[k] && sum(rep.members, k) === t[k]));
    check(`${label}: KPI cards match`, (await text('[data-testid="an-kpi-total"]')) === String(t.total) &&
      (await text('[data-testid="an-kpi-rate"]')) === (t.total ? `${Number.isInteger(rep.rates.success_pct) ? rep.rates.success_pct : rep.rates.success_pct.toFixed(1)}%` : "–")
      && rep.rates.success_pct === (t.total ? Math.round((1000 * t.authorized) / t.total) / 10 : null) &&
      (await text('[data-testid="an-kpi-denied"]')) === String(t.denied + t.suspicious) &&
      (await text('[data-testid="an-kpi-alerts"]')) === String(rep.alerts.total));
    const pts = await page.locator('[data-testid="trend-chart"] [data-bucket-total]').evaluateAll((xs) => xs.map((x) => Number(x.getAttribute("data-bucket-total"))));
    check(`${label}: trend chart plots every backend bucket`, same(pts, rep.trend.map((b) => b.total)), `${pts.length} points`);
    const hours = await page.locator('[data-testid="hour-chart"] [data-hour]').evaluateAll((xs) => xs.map((x) => Number(x.getAttribute("data-total"))));
    check(`${label}: 24 time-of-day bars match`, same(hours, rep.by_hour.map((h) => h.total)));
    const sus = await page.locator('[data-testid="suspicious-chart"] [data-suspicious]').evaluateAll((xs) => xs.map((x) => [Number(x.getAttribute("data-suspicious")), Number(x.getAttribute("data-alerts"))]));
    check(`${label}: suspicious chart matches`, same(sus, rep.trend.map((b) => [b.suspicious, b.alerts])));
    const slices = await page.locator("[data-slice]").evaluateAll((xs) => Object.fromEntries(xs.map((x) => [x.getAttribute("data-slice"), Number(x.getAttribute("data-count"))])));
    check(`${label}: distribution matches`, same(slices, { allowed: t.authorized, denied: t.denied, suspicious: t.suspicious, hold: t.hold }) &&
      (await text('[data-testid="an-dist-total"]')) === String(t.total));
    const mem = await page.locator("[data-member-key]").evaluateAll((xs) => xs.map((x) => [x.getAttribute("data-member-key"), Number(x.getAttribute("data-total"))]));
    check(`${label}: member statistics match`, same(mem, rep.members.map((m) => [m.key, m.total])), mem.map((m) => m.join(":")).join(" "));
    const ho = rep.hold_outcomes;
    check(`${label}: HOLD outcomes line matches`, ho.raised === 0 ? /No HOLD/.test(await text('[data-testid="an-hold-outcomes"]'))
      : (await text('[data-testid="an-hold-outcomes"]')).includes(`${ho.approved} approved · ${ho.denied} denied · ${ho.expired} expired`));
    if (rng !== "all" && rep.previous) {
      const p = rep.previous.total;
      const exp = p === 0 ? (t.total ? "None in previous period" : "No change") : `${Math.round(((t.total - p) / p) * 100) > 0 ? "+" : ""}${Math.round(((t.total - p) / p) * 100)}%`;
      check(`${label}: change vs previous period is computed from real counts`, (await text('[data-testid="an-kpi-total-sub"]')).includes(exp), `${await text('[data-testid="an-kpi-total-sub"]')} (prev ${p})`);
    }
    if (rng === "7d" && label === "7D" && results.filter((r) => r.test.includes("7D: KPI")).length === 1) await page.screenshot({ path: `${out}/01-analytics-7d.png` });
    if (rng === "30d") await page.screenshot({ path: `${out}/02-analytics-30d.png` });
    if (rng === "24h") await page.screenshot({ path: `${out}/03-analytics-24h.png` });
    if (rng === "all") await page.screenshot({ path: `${out}/04-analytics-all.png` });
  }

  // tooltip on the trend chart shows that bucket's numbers
  const rep = await apiGet("/api/analytics?range=7d");
  const idx = rep.trend.findIndex((b) => b.total === Math.max(...rep.trend.map((x) => x.total)));
  await page.locator(`[data-testid="trend-chart"] rect[data-bucket="${idx}"]`).hover();
  await settle(400);
  const tip = await text('[data-testid="trend-chart"] .an-tip');
  check("Trend tooltip shows the hovered bucket's counts", tip.includes(`Total attempts${rep.trend[idx].total}`) && tip.includes(`Allowed${rep.trend[idx].authorized}`), tip);
  await page.screenshot({ path: `${out}/05-trend-tooltip.png` });
  await page.locator('[data-testid="hour-chart"] [data-hour="8"] rect').last().hover();
  await settle(300);
  check("Time-of-day tooltip names the hour", /08:00–09:00/.test(await text('[data-testid="hour-chart"] .an-tip')));
  await page.mouse.move(5, 5);

  // CSV export
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export CSV" }).click()]);
  const rows = readFileSync(await dl.path(), "utf8").trim().split("\n").map((l) => l.split(","));
  const s = rows.find((r) => r[0] === "summary");
  check("CSV report: summary equals the page totals", s && Number(s[4]) === rep.totals.total && Number(s[5]) === rep.totals.authorized, s?.join(","));
  check("CSV report: trend rows add up to the total", rows.filter((r) => r[0] === "trend").reduce((a, r) => a + Number(r[4]), 0) === rep.totals.total);
  check("CSV report: has time-of-day, member and HOLD sections", rows.filter((r) => r[0] === "time_of_day").length === 24 &&
    rows.filter((r) => r[0] === "member").length === rep.members.length && rows.some((r) => r[0] === "hold_outcomes"));

  // live update: a new recorded decision appears without reloading. Manual unlock is refused while a visitor waits for
  // WhatsApp approval, so the seeded waiting requests are rejected first with their signed links (as from WhatsApp).
  const token = process.env.SHS_TEST_TOKEN;
  const dataDir = process.env.SHS_TEST_DATA_DIR;
  const beDir = new URL("../../backend/", import.meta.url).pathname;
  const refusedWhileWaiting = await page.request.post(`${base}/api/access/manual-unlock`, { headers: { Authorization: `Bearer ${token}` }, data: { note: "while a visitor waits" } });
  check("Manual unlock is refused while a visitor waits for WhatsApp approval", !dataDir || refusedWhileWaiting.status() === 409, refusedWhileWaiting.status());
  for (const h of (await (await page.request.get(`${base}/api/access/decisions?pending_holds=true&limit=50`)).json()).items ?? []) {
    const links = JSON.parse(execFileSync("python3", ["tests/issue_approval_links.py", dataDir, `${dataDir}/shs.db`, String(h.id), "600"], { cwd: beDir }).toString());
    await page.request.post(`${base}/api/approvals/${links.reject}`, { headers: { Authorization: `Bearer ${token}` }, data: { action: "reject" } });
  }
  await settle(2500);
  const before = Number(await text('[data-testid="an-kpi-total"]'));
  const res = await page.request.post(`${base}/api/access/manual-unlock`, { headers: { Authorization: `Bearer ${token}` }, data: { note: "analytics live update test" } });
  await settle(2500);
  check("New attempts appear without reloading", res.ok() && (await text('[data-testid="an-kpi-total"]')) === String(before + 1));

  // other pages unchanged and reachable
  for (const p of ["Dashboard", "Live Monitoring", "Access Management", "Security Events", "Settings"]) {
    await page.locator("nav a", { hasText: p }).click();
    await settle(p === "Dashboard" || p === "Live Monitoring" ? 2500 : 1200);
    check(`"${p}" still opens`, (await text('nav a[aria-current="page"]')) === p);
    if (p === "Dashboard") await page.screenshot({ path: `${out}/06-dashboard.png` });
    if (p === "Security Events") await page.screenshot({ path: `${out}/07-security-events.png` });
  }
}

check("Analytics only read from the API (no POST/PUT/PATCH/DELETE)", writes.filter((w) => !w.includes("manual-unlock")).length === 0, writes.join(" | "));
check("No page errors", errors.filter((e) => !/Failed to load resource|ERR_CONNECTION_REFUSED|WebSocket/.test(e)).length === 0, errors.join(" | "));
console.log(JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
await browser.close();
