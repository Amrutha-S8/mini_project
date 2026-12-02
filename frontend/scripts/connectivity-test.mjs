/**
 * Stage 1: global connectivity on all six pages, against the real backend (started and stopped here).
 *   online      every page: System Online, its data endpoints answer, no 5xx / failed API requests / console errors,
 *               polling rate stays reasonable
 *   database    the database file is damaged in place (another process), then restored: every page says
 *               "database unavailable" (not offline) with Retry now; recovery without a reload
 *   offline     backend stopped: every page says Backend Offline with Retry now; checks back off;
 *               backend started again: Retry now / automatic recovery, live updates reconnect
 *   camera      camera permission denied on Live Monitoring: a camera error, the backend stays Online
 * Usage: node scripts/connectivity-test.mjs <backendDir> <dataDir> <outDir>
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [BE, DATA, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
rmSync(DATA, { recursive: true, force: true });
const base = "http://127.0.0.1:8000";
const PAGES = ["Dashboard", "Live Monitoring", "Access Management", "Security Events", "Analytics", "Settings"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
  console.error(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : String(detail).slice(0, 240)}`);
};
let n = 0;
function backend() {
  const env = { ...process.env, SHS_DATA_DIR: DATA };
  delete env.SHS_ADMIN_TOKEN;
  const fd = openSync(`${out}/backend-${++n}.log`, "a");
  return spawn("python3", ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"], { cwd: BE, env, stdio: ["ignore", fd, fd] });
}
async function stop(p) {
  if (!p || p.exitCode !== null) return;
  const done = new Promise((r) => p.once("exit", r));
  p.kill("SIGTERM");
  const t = setTimeout(() => p.kill("SIGKILL"), 3000);
  await done; clearTimeout(t); await sleep(500);
}
async function up() {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base + "/api/health")).ok) return true; } catch { /* starting */ } await sleep(250); }
  return false;
}
const dbFiles = () => ["shs.db", "shs.db-wal", "shs.db-shm"].map((f) => `${DATA}/${f}`).filter(existsSync);
function breakDb() {
  const saved = new Map(dbFiles().map((f) => [f, readFileSync(f)]));
  for (const [f, b] of saved) writeFileSync(f, Buffer.alloc(b.length), { flag: "r+" }); // same file, garbage contents
  return () => { for (const [f, b] of saved) writeFileSync(f, b, { flag: "r+" }); };
}

let be = backend();
check("Backend starts; GET /api/health answers ok with the database connected", await up() && (await (await fetch(base + "/api/health")).json()).database === true);

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["camera"] });
const page = await ctx.newPage();
const consoleErrors = [], pageErrors = [], bad = [], failed = [];
let reqs = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text().slice(0, 160)));
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
page.on("request", (r) => { if (r.url().includes("/api/")) reqs.push({ t: Date.now(), url: r.url().replace(base, "").replace(/\?.*/, "") }); });
page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) bad.push(`${r.status()} ${r.url().replace(base, "")}`); });
page.on("requestfailed", (r) => { if (r.url().includes("/api/")) failed.push(`${r.url().replace(base, "").replace(/\?.*/, "")} ${r.failure()?.errorText}`); });
const text = async (sel) => ((await page.locator(sel).first().innerText({ timeout: 2000 }).catch(() => "")) ?? "").replace(/\s+/g, " ").trim();
const header = () => text('[data-testid="backend-status"]');
const go = async (label) => { await page.locator("nav a", { hasText: label }).first().click(); };
const waitFor = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(300); } return false; };
const resetLogs = () => { consoleErrors.length = 0; bad.length = 0; failed.length = 0; reqs = []; };

// ---------------------------------------------------------------- online, every page
await page.goto(`${base}/#/dashboard`, { waitUntil: "load" });
await sleep(3000);
const perPage = {};
for (const label of PAGES) {
  resetLogs();
  await go(label);
  await sleep(12000);
  const h = await header();
  const rpm = Math.round(reqs.filter((r) => Date.now() - r.t <= 10000).length * 6);
  const urls = [...new Set(reqs.map((r) => r.url))];
  perPage[label] = { header: h, rpm, endpoints: urls.length };
  // in the sandbox the face models are not installed: the header says so, and that is not "offline"
  check(`${label}: header online (backend + database answer)`, /^System Online/.test(h) && !/database|token/.test(h), h);
  check(`${label}: data comes from the backend (${urls.length} endpoints), no 5xx and no failed API requests`, urls.length >= 1 && bad.length === 0 && failed.length === 0,
    [...bad, ...failed].join(" | ") || urls.join(","));
  check(`${label}: no console errors`, consoleErrors.length === 0, consoleErrors.join(" | "));
  check(`${label}: request rate is reasonable (${rpm}/min)`, rpm <= 60, urls.join(","));
  await page.screenshot({ path: `${out}/online-${label.toLowerCase().replace(/ /g, "-")}.png` });
}
check("Recognition unavailable is shown as a dependent service, not offline", /recognition off/.test(perPage.Dashboard.header), perPage.Dashboard.header);

// ---------------------------------------------------------------- camera permission denied: not a backend error
{
  const c2 = await browser.newContext({ viewport: { width: 1366, height: 768 } }); // no camera permission granted
  const p2 = await c2.newPage();
  await p2.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Permission denied", "NotAllowedError"); };
  });
  await p2.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
  await sleep(5000);
  const body = (await p2.locator("main").innerText()).replace(/\s+/g, " ");
  const h2 = await p2.locator('[data-testid="backend-status"]').innerText();
  check("Camera permission denied: Live Monitoring shows a camera error, header stays System Online", /denied|permission|blocked/i.test(body) && /^System Online/.test(h2), `${h2} | ${body.slice(0, 160)}`);
  await p2.screenshot({ path: `${out}/camera-denied.png` });
  await c2.close();
}

// ---------------------------------------------------------------- database unavailable
await go("Dashboard");
await sleep(2500);
resetLogs();
let restore = breakDb();
const dbDown = await waitFor(async () => /database unavailable/.test(await header()), 15000);
check("Database damaged: header says database unavailable (not Backend Offline)", dbDown && !/Backend Offline/.test(await header()), await header());
check("Database damaged: Dashboard banner says Database unavailable, with Retry now", await waitFor(async () => /Database unavailable/.test(await text('[data-testid="dash-banner"]')), 12000)
  && (await page.locator('[data-testid="header-retry"]').count()) === 1, await text('[data-testid="dash-banner"]'));
check("Database damaged: Security status is not Protected or Offline", ["unknown"].includes(await page.locator('[data-testid="dash-status"]').getAttribute("data-state")),
  await page.locator('[data-testid="dash-status"]').getAttribute("data-state"));
await page.screenshot({ path: `${out}/database-dashboard.png` });
for (const label of PAGES.slice(1)) {
  await go(label);
  await sleep(4000);
  const h = await header();
  check(`Database damaged: ${label} says database unavailable with Retry now`, /database unavailable/.test(h) && (await page.locator('[data-testid="header-retry"]').count()) === 1, h);
}
check("Database damaged: the backend answers 503 'database unavailable', never 500", bad.every((b) => b.startsWith("503")), bad.slice(0, 5).join(" | "));
await page.screenshot({ path: `${out}/database-settings.png` });
restore();
await page.locator('[data-testid="header-retry"]').click();
const dbBack = await waitFor(async () => /^System Online/.test(await header()) && !/database/.test(await header()), 8000);
check("Database restored + Retry now: online again without a page reload", dbBack, await header());
await sleep(6000);
// Settings shows saved values: no offline notice, and the relock drop-down shows the backend's value
const settingsLoaded = async () => {
  if ((await page.locator('[data-testid="st-basis"]').count()) !== 0) return false;
  const sel = page.locator('[data-testid="st-relock-seconds"]');
  if ((await sel.count()) === 0) return false;
  const want = (await (await fetch(`${base}/api/access/settings`)).json()).relock_seconds;
  return Number(await sel.inputValue()) === want;
};
check("Database restored: Settings shows saved values again", await settingsLoaded(), await text('[data-testid="st-basis"]').catch(() => "no offline notice"));

// ---------------------------------------------------------------- backend stopped and restarted
await stop(be);
const off = await waitFor(async () => (await header()) === "Backend Offline", 15000);
check("Backend stopped: header says Backend Offline", off, await header());
for (const label of PAGES) {
  await go(label);
  await sleep(2500);
  check(`Backend stopped: ${label} says Backend Offline with Retry now`, (await header()) === "Backend Offline" && (await page.locator('[data-testid="header-retry"]').count()) === 1, await header());
}
await page.screenshot({ path: `${out}/offline-settings.png` });
reqs = [];
await sleep(30000);
const health30 = reqs.filter((r) => r.url === "/api/health").length;
check(`Backend stopped: health checks back off (${health30} in 30 s, not every 5 s)`, health30 > 0 && health30 <= 5, health30);
const t0 = Date.now();
be = backend();
await up();
await page.locator('[data-testid="header-retry"]').click();
const back = await waitFor(async () => /^System Online/.test(await header()), 8000);
const recoveredIn = Date.now() - t0;
check(`Backend restarted + Retry now: online again (${Math.round(recoveredIn / 1000)} s after start)`, back, await header());
const reloaded = await waitFor(settingsLoaded, 8000);
check("Backend restarted: the open page reloads its data (live updates reconnect at once)", reloaded, await text('[data-testid="st-basis"]').catch(() => ""));
await page.screenshot({ path: `${out}/recovered-settings.png` });

// automatic recovery without clicking
await stop(be);
await waitFor(async () => (await header()) === "Backend Offline", 15000);
be = backend();
await up();
const auto = await waitFor(async () => /^System Online/.test(await header()), 35000);
check("Backend restarted: recovers automatically without Retry now (within the 30 s back-off)", auto, await header());

check("No page errors during the whole run", pageErrors.length === 0, pageErrors.join(" | "));
console.log(JSON.stringify({ results, perPage }, null, 1));
await browser.close();
await stop(be);
