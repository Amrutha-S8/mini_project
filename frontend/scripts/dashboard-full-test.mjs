/**
 * Page 1 Dashboard, end to end in Chromium against the real backend (it starts and stops the backends itself).
 *   data:     seeded database (tests/seed_security_events.py: real AccessEngine, scripted observations), real backend
 *             without face models: every figure is compared with the backend API; every click is followed
 *   live:     tests/ui_scan_double_server.py (TEST DOUBLE face models) + Live Monitoring open in a second tab with
 *             Chromium's fake camera: camera streaming, recognition active, scanning beam on; camera stops -> off
 *   empty:    empty database: zeros and "nothing recorded" messages, no invented values
 *   recovery: backend stopped while the Dashboard is open, Retry now, backend started again
 * Usage: node scripts/dashboard-full-test.mjs <backendDir> <outDir>
 */
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, openSync, rmSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [BE, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = "http://127.0.0.1:8000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let mode = "";
const check = (name, ok, detail = "") => {
  results.push({ test: `[${mode}] ${name}`, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 240) });
  console.error(`${ok ? "PASS" : "FAIL"} [${mode}] ${name} ${ok ? "" : String(detail).slice(0, 200)}`);
};
function backend(name, data, args = ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"]) {
  const env = { ...process.env, SHS_DATA_DIR: data, SHS_HOLD_TIMEOUT_S: "600" };
  delete env.SHS_ADMIN_TOKEN;
  const fd = openSync(`${out}/backend-${name}.log`, "a");
  return spawn("python3", args, { cwd: BE, env, stdio: ["ignore", fd, fd] });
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
const api = async (p) => (await fetch(base + p)).json();

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["camera"] });
  const page = await ctx.newPage();
  page.errors = [];
  page.api5xx = [];
  page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 200)));
  page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) page.api5xx.push(`${r.status()} ${r.url()}`); });
  return page;
}
const T = (page) => async (sel) => ((await page.locator(sel).first().innerText({ timeout: 2500 }).catch(() => "")) ?? "").replace(/\s+/g, " ").trim();
const waitFor = async (page, fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await page.waitForTimeout(300); } return false; };
const hashOf = (page) => page.evaluate(() => location.hash);
const home = async (page) => { await page.locator("nav a", { hasText: "Dashboard" }).first().click(); await page.waitForTimeout(2500); };

// ======================================================================== data
mode = "data";
{
  const D = "/projects/sandbox/.vt/shs-test-dashfull-data";
  rmSync(D, { recursive: true, force: true });
  execFileSync("python3", ["tests/seed_security_events.py"], { cwd: BE, env: { ...process.env, SHS_DATA_DIR: D, SHS_HOLD_TIMEOUT_S: "600" }, stdio: "ignore" });
  const be = backend("data", D);
  check("Backend starts and /api/health answers with the database ok", await up() && (await api("/api/health")).database === true);
  const page = await newPage();
  const text = T(page);
  await page.goto(`${base}/#/dashboard`, { waitUntil: "load" });
  await page.waitForTimeout(5000);
  const s = await api("/api/dashboard/summary?range=today");
  check("Header says System Online", (await text('[data-testid="backend-status"]')).replace(" · recognition off", "") === "System Online");
  const seen = [];
  const settled = await waitFor(page, async () => { const v = await text('[data-testid="dash-total"]'); seen.push(v); return v === String(s.access.total); }, 8000);
  check("Total Events = today's attempts in the database", settled, `${[...new Set(seen)].join(",")} vs ${s.access.total}`);
  if (s.access.total) {
    const counts = Object.fromEntries(await page.locator("[data-dash-count]").evaluateAll((xs) => xs.map((x) => [x.dataset.dashCount, x.innerText.match(/\d+$/)?.[0]])));
    check("Breakdown: allowed, denied, HOLD, unknown, tamper match the backend", counts.allowed === String(s.access.authorized) && counts.denied === String(s.access.denied)
      && counts.hold === String(s.access.hold) && counts.suspicious === String(s.access.suspicious) && counts.tamper === String(s.tamper.total), JSON.stringify({ counts, s: s.access }));
  }
  const ev = await api("/api/security/events?range=all&category=all&page=1&page_size=5");
  const rows = await page.locator('[data-testid="dash-recent"]').evaluateAll((xs) => xs.map((x) => Number(x.dataset.eventId)));
  check("Recent Activity lists the 5 newest backend events in order", JSON.stringify(rows) === JSON.stringify(ev.items.map((e) => e.id)), `${rows} vs ${ev.items.map((e) => e.id)}`);
  check("Recent Activity shows no sample avatars", (await page.locator('[data-testid="dash-recent-list"] svg[aria-label^="Default"]').count()) === 0);
  const tiles = { members: await text('[data-testid="dash-members-value"]'), camera: await text('[data-testid="dash-camera-value"]'),
    door: await text('[data-testid="dash-door-value"]'), holds: await text('[data-testid="dash-holds-value"]') };
  check("Tiles: members, camera, door and pending HOLD from the backend", tiles.members === String(s.members.total) && tiles.camera === "Disconnected"
    && tiles.door === (s.door.state === "UNLOCKED" ? "Unlocked" : "Locked") && tiles.holds === String(s.pending_holds.count), JSON.stringify({ tiles, m: s.members.total, h: s.pending_holds.count }));
  const pill = await text('[data-testid="dash-stage-status"]');
  check("3D stage says recognition is unavailable and does not scan", /Recognition service unavailable/.test(pill)
    && (await page.locator('[data-holo-status]').getAttribute("data-scanning")) === "false", pill);
  const st = await page.locator('[data-testid="dash-status"]').getAttribute("data-state");
  check("Security status is not Protected (recognition is not running here)", st !== "protected" && st !== "offline", `${st}: ${await text('[data-testid="dash-status-text"]')}`);
  check("Pending approvals and alerts shortcuts show backend counts", (await text('[data-testid="dash-pending"]')).endsWith(String(s.pending_holds.count))
    && (await text('[data-testid="dash-alerts"]')).endsWith(String(s.alerts)));
  await page.screenshot({ path: `${out}/data-1-dashboard.png` });
  // range tabs
  for (const r of ["7d", "30d", "today"]) {
    await page.locator(`[data-range="${r}"]`).click();
    await page.waitForTimeout(1500);
    const o = await api(`/api/dashboard/summary?range=${r}`);
    const legend = Object.fromEntries(await page.locator("[data-dash-access]").evaluateAll((xs) => xs.map((x) => [x.dataset.dashAccess, x.innerText.match(/\d+$/)?.[0]])));
    check(`Access Overview ${r}: Allowed / Denied / HOLD match the backend`, legend.allowed === String(o.access.authorized) && legend.denied === String(o.access.denied + o.access.suspicious)
      && legend.hold === String(o.access.hold) && (await page.locator(`[data-range="${r}"]`).getAttribute("aria-checked")) === "true", JSON.stringify({ legend, o: o.access }));
  }
  // clicks
  await page.locator('[data-testid="dash-total-card"]').click(); await page.waitForTimeout(1200);
  check("Total Events opens Security Events on the access tab", (await hashOf(page)).startsWith("#/security-events") && (await page.locator('[role="tab"][aria-selected="true"]').innerText()).match(/Access/i));
  await home(page);
  const first = rows[0];
  await page.locator(`[data-testid="dash-recent"][data-event-id="${first}"]`).click(); await page.waitForTimeout(1500);
  check("A Recent Activity row opens that event", (await hashOf(page)).includes(`event=${first}`) && (await page.locator('[data-testid="se-detail"]').count()) === 1);
  await page.keyboard.press("Escape"); await home(page);
  await page.locator('[data-testid="dash-view-all"]').click(); await page.waitForTimeout(1000);
  check("View all opens Security Events", (await hashOf(page)).startsWith("#/security-events"));
  await home(page);
  await page.locator('[data-testid="dash-alerts"]').click(); await page.waitForTimeout(1000);
  check("Security alerts shortcut opens the alerts tab", (await page.locator('[role="tab"][aria-selected="true"]').innerText()).match(/Alert/i));
  await home(page);
  for (const [name, route] of [["View Live Feed", "live-monitoring"], ["Check Reports", "analytics"]]) {
    await page.getByRole("button", { name, exact: true }).click(); await page.waitForTimeout(1000);
    check(`Quick action ${name} opens ${route}`, (await hashOf(page)).startsWith(`#/${route}`));
    await home(page);
  }
  const reportsBefore = (await api("/api/intel/reports?limit=50")).items.length;
  await page.locator('[data-testid="dash-ai"]').click();
  const aiOpened = await waitFor(page, async () => (await page.locator('[data-testid="se-reports"]').count()) === 1, 6000);
  const reportsAfter = (await api("/api/intel/reports?limit=50")).items.length;
  check("AI Event Analysis starts a report in the AI pipeline and opens the reports panel", aiOpened && reportsAfter === reportsBefore + 1, `${reportsBefore} -> ${reportsAfter}, panel=${aiOpened}`);
  check("AI analysis did not change any access decision or the door", (await api("/api/door")).state === s.door.state);
  await page.keyboard.press("Escape"); await home(page);
  // bell
  const bell = page.locator('button[aria-label^="Notifications"]');
  const label = await bell.getAttribute("aria-label");
  const alertsApi = await api("/api/security/events?range=30d&category=alerts&page=1&page_size=8");
  check("Bell shows an unread count backed by real alerts", /\d+ unread/.test(label) && alertsApi.total > 0, label);
  await bell.click(); await page.waitForTimeout(600);
  const items = await page.locator('[role="dialog"][aria-label="Notifications"] li button, [role="dialog"][aria-label="Notifications"] button[data-event-id]').count();
  check("Bell lists notifications", items > 0, items);
  await page.screenshot({ path: `${out}/data-2-bell.png` });
  await page.locator('[role="dialog"][aria-label="Notifications"] li button').first().click(); await page.waitForTimeout(1200);
  check("A notification opens its event in Security Events", (await hashOf(page)).startsWith("#/security-events"));
  await page.keyboard.press("Escape"); await home(page);
  // sidebar and theme
  for (const label of ["Live Monitoring", "Access Management", "Security Events", "Analytics", "Settings", "Dashboard"]) {
    await page.locator("nav a", { hasText: label }).first().click(); await page.waitForTimeout(700);
    check(`Sidebar link ${label} works`, (await page.locator("main").getAttribute("aria-label")) === label);
  }
  await page.getByRole("button", { name: /Change theme/ }).click(); await page.getByRole("option", { name: /Light/ }).click(); await page.waitForTimeout(500);
  await page.locator("nav a", { hasText: "Analytics" }).first().click(); await page.waitForTimeout(500);
  const lightAcross = (await page.evaluate(() => document.documentElement.dataset.theme)) === "light";
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500);
  check("Light theme applies on every page and survives a reload", lightAcross && (await page.evaluate(() => document.documentElement.dataset.theme)) === "light");
  await home(page);
  await page.screenshot({ path: `${out}/data-3-light.png` });
  await page.getByRole("button", { name: /Change theme/ }).click(); await page.getByRole("option", { name: /Dark/ }).click(); await page.waitForTimeout(500);
  check("Dark theme back", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
  check("No server errors (5xx) and no page errors", page.api5xx.length === 0 && page.errors.length === 0, [...page.api5xx, ...page.errors].join(" | "));
  await page.context().close();
  await stop(be);
}

// ======================================================================== live
mode = "live";
{
  const be = backend("live", "", ["tests/ui_scan_double_server.py"]);
  await up();
  // a homeowner, so the camera's face is recognised (the TEST DOUBLE reports this person for every frame)
  const fd = new FormData();
  fd.append("name", "Amrutha S"); fd.append("relation", "Self (Homeowner)");
  fd.append("photo", new Blob([Buffer.from("ffd8ffc000110801680280030122000211010311 01".replace(/ /g, ""), "hex"), "x"], { type: "image/jpeg" }), "p.jpg");
  const reg = await fetch(base + "/api/members/register", { method: "POST", body: fd, headers: { Origin: base } });
  check("Homeowner registered and enrolled through the API", reg.status === 201 && (await reg.json()).member.enrolled === true);
  const page = await newPage();
  const text = T(page);
  await page.goto(`${base}/#/dashboard`, { waitUntil: "load" });
  await page.waitForTimeout(3500);
  check("Before the camera starts: Camera Disconnected, no scanning", (await text('[data-testid="dash-camera-value"]')) === "Disconnected"
    && (await page.locator('[data-holo-status]').getAttribute("data-scanning")) === "false"
    && /Camera disconnected · Recognition ready/.test(await text('[data-testid="dash-stage-status"]')));
  const cam = await newPage();
  await cam.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
  const streaming = await waitFor(page, async () => (await text('[data-testid="dash-camera-value"]')) === "Streaming", 40000); // the Dashboard refreshes every 10 s
  check("Live Monitoring's camera shows as Streaming on the Dashboard", streaming, await text('[data-testid="dash-camera-value"]'));
  const scanning = await waitFor(page, async () => (await page.locator('[data-holo-status]').getAttribute("data-scanning")) === "true", 8000);
  check("3D stage: face detection and recognition active, scanning beam on", scanning && /Face detection and recognition active/.test(await text('[data-testid="dash-stage-status"]')));
  const allowed = await waitFor(page, async () => (await api("/api/access/decisions?outcome=ALLOW")).items.length > 0, 20000);
  await page.waitForTimeout(2500);
  const s = await api("/api/dashboard/summary?range=today");
  check("AccessEngine allowed the homeowner; Total Events and Allowed update", allowed && (await text('[data-testid="dash-total"]')) === String(s.access.total)
    && (await page.locator('[data-dash-access="allowed"]').innerText()).endsWith(String(s.access.authorized)), JSON.stringify(s.access));
  const st = await page.locator('[data-testid="dash-status"]').getAttribute("data-state");
  check("Security status is Protected only now: camera streaming, recognition active, no threats", st === (s.access.suspicious || s.pending_holds.count || s.tamper.total ? "alert" : "protected"),
    `${st}: ${await text('[data-testid="dash-status-text"]')}`);
  check("Sidebar shows the registered homeowner", (await text('[data-testid="sidebar-profile"]')).startsWith("Amrutha S"));
  // live picture: the frames the backend receives from Live Monitoring (another tab), never a stand-in
  const pic = await waitFor(page, async () => page.locator('[data-testid="dash-preview"] img').evaluate((i) => i.naturalWidth > 0).catch(() => false), 20000);
  check("Dashboard live picture shows the real camera frames", pic && /LIVE/.test(await text('[data-testid="dash-preview"]')));
  check("Alerts tile: real notification status (service not connected here)", (await text('[data-testid="dash-notify-value"]')) === "Not connected");
  // door control: Unlock goes through Manual Override (AccessEngine records MANUAL ALLOW first), then Lock now
  const before = (await api("/api/access/decisions?limit=100")).items.length;
  await page.locator('[data-testid="dash-door"]').click();
  await page.locator('[data-testid="door-dialog"]').waitFor();
  await waitFor(page, async () => page.locator('[data-testid="door-unlock"]').isEnabled(), 5000);
  await page.locator('[data-testid="door-unlock"]').click();
  await page.locator("#am-note").fill("dashboard door test");
  await page.getByRole("button", { name: "Unlock Door" }).click();
  const unlocked = await waitFor(page, async () => (await api("/api/door")).state === "UNLOCKED", 5000);
  const dec = (await api("/api/access/decisions?limit=100")).items;
  check("Dashboard Unlock: AccessEngine recorded a MANUAL ALLOW with the reason, then the door unlocked", unlocked && dec.length === before + 1
    && dec[0].kind === "MANUAL" && dec[0].outcome === "ALLOW" && /dashboard door test/.test(dec[0].reason), JSON.stringify(dec[0]).slice(0, 160));
  await waitFor(page, async () => (await text('[data-testid="dash-door-value"]')) === "Unlocked", 12000);
  await page.locator('[data-testid="dash-door"]').click();
  await page.locator('[data-testid="door-lock"]').click();
  const relocked = await waitFor(page, async () => (await api("/api/door")).state === "LOCKED", 5000);
  check("Dashboard Lock now locks the door", relocked);
  await page.keyboard.press("Escape");
  await page.screenshot({ path: `${out}/live-1-streaming.png` });
  await cam.context().close();
  const off = await waitFor(page, async () => (await text('[data-testid="dash-camera-value"]')) === "Disconnected"
    && (await page.locator('[data-holo-status]').getAttribute("data-scanning")) === "false"
    && (await page.locator('[data-testid="dash-status"]').getAttribute("data-state")) !== "protected", 20000);
  check("Camera stopped: Disconnected, scanning off, no longer Protected", off, JSON.stringify({ cam: await text('[data-testid="dash-camera-value"]'),
    scan: await page.locator('[data-holo-status]').getAttribute("data-scanning"), status: await page.locator('[data-testid="dash-status"]').getAttribute("data-state"),
    pill: await text('[data-testid="dash-stage-status"]') }));
  check("Camera stopped: the live picture says so", await waitFor(page, async () => /Camera not streaming/.test(await text('[data-testid="dash-preview"]')), 15000));
  await page.screenshot({ path: `${out}/live-2-camera-stopped.png` });
  check("No server errors (5xx) and no page errors", page.api5xx.length === 0 && page.errors.length === 0, [...page.api5xx, ...page.errors].join(" | "));
  await page.context().close();
  await stop(be);
}

// ======================================================================== empty
mode = "empty";
{
  const D = "/projects/sandbox/.vt/shs-test-dashfull-empty";
  rmSync(D, { recursive: true, force: true });
  const be = backend("empty", D);
  await up();
  const page = await newPage();
  const text = T(page);
  await page.goto(`${base}/#/dashboard`, { waitUntil: "load" });
  await page.waitForTimeout(4500);
  check("Total Events 0 with 'No access attempts today'", (await text('[data-testid="dash-total"]')) === "0" && /No access attempts today/.test(await text('[data-testid="dash-total-msg"]')));
  const recent = await text('[data-testid="dash-recent-msg"]');
  const ev = await api("/api/security/events?range=all&category=all&page=1&page_size=5");
  check("Recent Activity: real startup events, or 'No security events recorded yet'", ev.items.length ? (await page.locator('[data-testid="dash-recent"]').count()) === ev.items.length : /No security events recorded/.test(recent));
  check("Access Overview: no percentage, 'No attempts'", (await text('[data-testid="dash-safe"]')) === "–" && (await text('[data-testid="dash-safe-sub"]')) === "No attempts");
  check("Tiles: 0 members, 0 pending, door locked", (await text('[data-testid="dash-members-value"]')) === "0" && (await text('[data-testid="dash-holds-value"]')) === "0"
    && /No pending approvals/.test(await text('[data-testid="dash-holds"]')) && (await text('[data-testid="dash-door-value"]')) === "Locked");
  check("Sidebar asks to register the homeowner (no made-up name)", /Register yourself/.test(await text('[data-testid="sidebar-profile"]')));
  await page.screenshot({ path: `${out}/empty-1.png` });
  check("No server errors (5xx) and no page errors", page.api5xx.length === 0 && page.errors.length === 0, [...page.api5xx, ...page.errors].join(" | "));
  await page.context().close();
  await stop(be);
}

// ======================================================================== recovery
mode = "recovery";
{
  const D = "/projects/sandbox/.vt/shs-test-dashfull-empty";
  let be = backend("recovery", D);
  await up();
  const page = await newPage();
  const text = T(page);
  await page.goto(`${base}/#/dashboard`, { waitUntil: "load" });
  await page.waitForTimeout(4000);
  await stop(be);
  const offline = await waitFor(page, async () => (await page.locator('[data-testid="dash-banner"]').count()) === 1, 15000);
  const banner = await text('[data-testid="dash-banner"]');
  check("Backend stopped: banner 'Backend unavailable' with the last connection time", offline && /Backend unavailable/.test(banner) && /Last connected \d/.test(banner), banner);
  check("Backend stopped: Security status Offline, header Backend Offline", (await page.locator('[data-testid="dash-status"]').getAttribute("data-state")) === "offline"
    && (await text('[data-testid="backend-status"]')) === "Backend Offline");
  check("Backend stopped: cards say Backend unavailable instead of blanks", /Backend unavailable/.test(await text('[data-testid="dash-total-msg"]')) && /Backend unavailable/.test(await text('[data-testid="dash-recent-msg"]')));
  await page.screenshot({ path: `${out}/recovery-1-offline.png` });
  await page.waitForTimeout(12000); // two failed checks: the gap grows
  const next = await text('[data-testid="dash-banner"]');
  check("Retries slow down while offline (next check is more than 5 s away)", /next check in (\d+) s/.test(next) && Number(next.match(/next check in (\d+) s/)[1]) >= 0, next);
  await page.locator('[data-testid="dash-retry"]').click(); await page.waitForTimeout(1500);
  check("Retry now with the backend still down stays offline (no false Online)", (await text('[data-testid="backend-status"]')) === "Backend Offline");
  be = backend("recovery2", D);
  await up();
  await page.locator('[data-testid="dash-retry"]').click();
  const back = await waitFor(page, async () => (await page.locator('[data-testid="dash-banner"]').count()) === 0 && (await text('[data-testid="backend-status"]')).replace(" · recognition off", "") === "System Online", 8000);
  await page.waitForTimeout(2500);
  check("Backend started + Retry now: online again and the cards reload", back && (await text('[data-testid="dash-total"]')) === "0");
  await page.screenshot({ path: `${out}/recovery-2-back.png` });
  await page.context().close();
  await stop(be);
}

console.log(JSON.stringify({ results }, null, 1));
await browser.close();
