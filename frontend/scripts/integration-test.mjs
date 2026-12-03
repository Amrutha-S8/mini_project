/**
 * Whole-application integration test: one backend, one browser session, all six pages.
 * Backend: tests/ui_scan_double_server.py (real backend: AccessEngine, database, events, WebSockets; the face models are
 * a TEST DOUBLE head that turns front/left/right/up/down and is always the same person).
 * Each page action is checked in the backend API, and the backend result is checked on the other pages.
 * Usage: node scripts/integration-test.mjs <baseUrl> <outDir>
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 }, permissions: ["camera"] })).newPage();
const errors = [], apiErrors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) apiErrors.push(`${r.status()} ${r.url()}`); });
page.on("requestfailed", (r) => { if (r.url().includes("/api/")) apiErrors.push(`failed ${r.url()} ${r.failure()?.errorText}`); });
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 240) });
  console.error(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : String(detail).slice(0, 200)}`);
};
const api = async (p) => (await page.request.get(base + p)).json();
const text = async (sel) => ((await page.locator(sel).first().innerText({ timeout: 3000 }).catch(() => "")) ?? "").replace(/\s+/g, " ").trim();
const go = async (route, wait = 3500) => { await page.locator("nav a", { hasText: route }).first().click(); await page.waitForTimeout(wait); };
const waitFor = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await page.waitForTimeout(300); } return false; };
let shot = 0;
const snap = (n) => page.screenshot({ path: `${out}/${String(++shot).padStart(2, "0")}-${n}.png` });

// ---------------------------------------------------------------- 0. start: empty database
await page.goto(`${base}/#/dashboard`, { waitUntil: "load" });
await page.waitForTimeout(4000);
check("Dashboard: header shows the real backend state (System Online)", (await text('[data-testid="backend-status"]')).replace(" · recognition off", "") === "System Online");
check("Dashboard: total events comes from the backend", (await text('[data-testid="dash-total"]')) !== "" && (await text('[data-testid="dash-total"]')) !== "–");
check("Sidebar: no homeowner registered yet, says so (not a made-up name)", (await page.locator('[data-testid="sidebar-profile"][data-state="none"]').count()) === 1, await text('[data-testid="sidebar-profile"]'));
await snap("dashboard-empty");

// ---------------------------------------------------------------- 1. Access Management: register with the 5-angle face scan
await go("Access Management");
await page.getByRole("button", { name: "Add Member" }).click();
await page.locator("#am-name").fill("Amrutha S");
await page.locator("#am-rel").selectOption("Self (Homeowner)");
await page.getByRole("button", { name: "Scan Face (5 angles)" }).click();
const scanned = await waitFor(async () => /Face scan: front, left, right, up and down captured/.test(await text('[data-testid="photo-kind"]')), 45000);
check("Access Management: guided face scan captures all five angles", scanned, await text('[data-testid="scan-hint"]'));
await page.getByRole("button", { name: "Register Member" }).click();
await page.waitForTimeout(3000);
let members = (await api("/api/members")).items;
const me = members.find((m) => m.name === "Amrutha S");
check("Access Management: Register saves the member in the database, enrolled from 5 faces", !!me && me.face_count === 5 && me.enrolled && me.has_photo, JSON.stringify(me ?? {}));
check("Access Management: the card shows the backend's enrolment status", (await text(`[data-member-id="${me?.id}"]`)).includes("Enrolled"), await text(`[data-member-id="${me?.id}"]`));
check("Sidebar: shows the registered homeowner from the backend", (await text('[data-testid="sidebar-profile"]')).startsWith("Amrutha S"), await text('[data-testid="sidebar-profile"]'));
await snap("access-registered");

// edit details through the UI: saved in the backend
await page.getByRole("button", { name: "Actions for Amrutha S" }).click();
await page.getByRole("menuitem", { name: /^Edit details/ }).click();
await page.locator("#am-name").fill("Amrutha S.");
await page.getByRole("button", { name: "Save Changes" }).click();
await page.waitForTimeout(1500);
check("Access Management: Edit details is saved in the backend", (await api("/api/members")).items.some((m) => m.id === me?.id && m.name === "Amrutha S."));
check("Sidebar: follows the edited name without a reload", await waitFor(async () => (await text('[data-testid="sidebar-profile"]')).startsWith("Amrutha S."), 5000),
  await text('[data-testid="sidebar-profile"]'));

// ---------------------------------------------------------------- 2. Live Monitoring: camera -> backend recognition -> AccessEngine -> door
await go("Live Monitoring", 1000);
const recognised = await waitFor(async () => (await api("/api/access/decisions?outcome=ALLOW")).items.some((d) => d.member_id === me?.id), 25000);
check("Live Monitoring: camera frames reach the backend and AccessEngine allows the enrolled member", recognised);
const doorEvents = (await api("/api/events?type=door_state&limit=20")).items;
check("Live Monitoring: the virtual door was unlocked by AccessEngine (door event recorded)", doorEvents.some((e) => e.data?.state === "UNLOCKED"), JSON.stringify(doorEvents.map((e) => e.data?.state)));
await page.waitForTimeout(1500);
const activity = await text(".activity-list");
check("Live Monitoring: Recent Camera Activity shows the backend decision", /Amrutha S\./.test(activity), activity.slice(0, 160));
await snap("live-recognised");
await page.getByRole("button", { name: "Stop", exact: true }).click().catch(() => {});
await page.waitForTimeout(800);

// ---------------------------------------------------------------- 3. Security Events
await go("Security Events");
const allow = (await api("/api/access/decisions?outcome=ALLOW")).items[0];
const evList = await text("table");
check("Security Events: the table lists the ALLOW decision from the database", /Amrutha S\./.test(evList), evList.slice(0, 200));
await page.locator('[data-testid="se-search"]').fill("Amrutha");
await page.waitForTimeout(1500);
check("Security Events: search is answered by the backend", /Amrutha S\./.test(await text("table")));
await snap("security-events");

// ---------------------------------------------------------------- 4. Analytics
await go("Analytics", 4000);
const an = await api("/api/analytics?range=7d");
const shownTotal = await text('[data-testid="an-kpi-total"]');
check("Analytics: Total Attempts equals the backend's count", an.totals && shownTotal === String(an.totals.total) && an.totals.total >= 1, `ui=${shownTotal} api=${an.totals?.total}`);
await snap("analytics");

// ---------------------------------------------------------------- 5. Dashboard updated by the same backend data
await go("Dashboard", 4000);
const dash = await text(".access-overview, [aria-label='Access overview']");
check("Dashboard: Access Overview now counts the allowed entry", /Allowed\s*[1-9]/.test(dash) || /Allowed [1-9]/.test(await text("main")), dash.slice(0, 120));
check("Dashboard: Recent Activity shows the latest backend event", (await text('[data-testid="dash-recent"]')) !== "");
await snap("dashboard-after");

// ---------------------------------------------------------------- 6. Settings round trip
await go("Settings", 3500);
const before = (await api("/api/settings")).access.face_access_enabled;
await page.getByRole("switch", { name: "Face Recognition access" }).click();
await page.locator('[data-testid="st-save"]').click(); // main-page cards are saved with Save Changes
await page.waitForTimeout(1500);
check("Settings: a switch change is saved in the backend", (await api("/api/settings")).access.face_access_enabled === !before);
await page.getByRole("switch", { name: "Face Recognition access" }).click();
await page.locator('[data-testid="st-save"]').click(); // main-page cards are saved with Save Changes
await page.waitForTimeout(1500);
check("Settings: switching back is saved too", (await api("/api/settings")).access.face_access_enabled === before);
const evs = (await api("/api/events?type=settings&limit=10")).items;
check("Settings: each change is logged as a security event", evs.length >= 2, evs.length);
await snap("settings");

check("No server errors (5xx) or failed API requests during the whole run", apiErrors.length === 0, apiErrors.slice(0, 4).join(" | "));
check("No page errors", errors.length === 0, errors.join(" | "));
console.log(JSON.stringify({ results }, null, 1));
await browser.close();
