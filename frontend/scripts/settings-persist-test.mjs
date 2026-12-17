/**
 * Settings end to end on the real backend: change every switch and drop-down in the UI, then check the values
 * after a browser reload and after a backend RESTART on the same database; backend stop/start while the page is
 * open; existing records are kept. Starts and stops the backend itself.
 * Usage: node scripts/settings-persist-test.mjs <backendDir> <dataDir> <outDir> <port>
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, openSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [BE, DATA, out, port = "8000"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = `http://127.0.0.1:${port}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = { ...process.env, SHS_DATA_DIR: DATA };
delete env.SHS_ADMIN_TOKEN;
let n = 0;
function startBackend() {
  const fd = openSync(`${out}/backend-${++n}.log`, "a");
  return spawn("python3", ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", port], { cwd: BE, env, stdio: ["ignore", fd, fd] });
}
async function stopBackend(p) {
  if (p.exitCode !== null) return;
  const done = new Promise((r) => p.once("exit", r));
  p.kill("SIGTERM");
  const t = setTimeout(() => p.kill("SIGKILL"), 3000);
  await done; clearTimeout(t); await sleep(500);
}
async function waitUp() {
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(base + "/api/health")).ok) return true; } catch { /* starting */ }
    await sleep(250);
  }
  return false;
}
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 240) });
  console.error(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : String(detail).slice(0, 200)}`);
};
const api = async (p) => (await fetch(base + p)).json();

let be = startBackend();
check("Backend starts and answers GET /api/health", await waitUp() && (await api("/api/health")).ok === true);
// existing records that must survive: a member and a security event
const fd = new FormData(); fd.append("name", "Existing Member"); fd.append("relation", "Brother");
await fetch(base + "/api/members/register", { method: "POST", body: fd, headers: { Origin: base } });
const before = { members: (await api("/api/members")).items.length, events: (await api("/api/events?limit=500")).items.length };

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-zygote", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 }, permissions: ["camera"] })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
await page.goto(`${base}/#/settings`, { waitUntil: "load" });
await page.waitForTimeout(3500);
const header = () => page.locator('[data-testid="backend-status"]').innerText();
check("Header says System Online", (await header()).replace(" · recognition off", "") === "System Online", await header());
check("Settings load from the backend (no offline notice)", (await page.locator('[data-testid="st-basis"]').count()) === 0 && (await page.locator('[data-testid="st-relock-seconds"]').count()) === 1);
// show everything: More settings (collapsed by default)
const expandAll = async () => {
  const b = page.locator('[data-testid="st-advanced-toggle"]');
  if ((await b.getAttribute("aria-expanded")) !== "true") await b.click();
  await page.waitForTimeout(1500);
};
// the main-page cards stage a change: Save Changes sends it (More settings save at once)
const saveIfStaged = async () => {
  const b = page.locator('[data-testid="st-save"]');
  if (!(await b.isEnabled())) return true;
  await b.click();
  await page.waitForTimeout(1300);
  return /^Cards above/.test(await page.locator('[data-testid="st-unsaved"]').innerText());
};
await expandAll();
check("No admin token prompt on this laptop", (await page.locator("#am-token").count()) === 0);

// ---- every drop-down that the backend saves
const pick = async (testid) => {
  const sel = page.locator(`[data-testid="${testid}"]`);
  if (await sel.isDisabled()) return [testid, "disabled"];
  const opts = await sel.locator("option").evaluateAll((os) => os.map((o) => o.value));
  const cur = await sel.inputValue();
  const next = opts.find((o) => o !== cur);
  await sel.selectOption(next, { timeout: 5000 });
  await page.waitForTimeout(900);
  if (!(await saveIfStaged())) return [testid, next, "not saved"];
  return [testid, next, await sel.inputValue()];
};
const picked = [];
const DROPS = ["st-relock-seconds", "st-sys-recognized_at_similarity-select", "st-sys-unknown_below_similarity-select", "st-sys-hold_timeout_s-select",
  "st-sys-snapshot_retention_days-select", "st-alert-level-select", "st-cooldown-select"];
for (const id of DROPS) {
  const r = await pick(id);
  picked.push(r);
  check(`Drop-down ${id} changes and saves`, r[1] !== "disabled" && r[1] === r[2], JSON.stringify(r));
}
// ---- Send Test Message: honest without a notification service
check("Send Test Message is off until the notification service is connected", await page.locator('[data-testid="st-n-test"]').isDisabled()
  && /WhatsApp is not linked yet/.test(await page.locator('[data-testid="st-n-status"]').innerText()));

// ---- every switch: flip it in the UI, wait for the backend to confirm
const switches = page.getByRole("switch");
const count = await switches.count();
const labels = [];
for (let i = 0; i < count; i++) {
  const s = switches.nth(i);
  const label = await s.getAttribute("aria-label");
  if (label === "Security Alerts") continue; // the main switch locks the alert types: flipped last
  if (label === "WhatsApp alerts" || label === "SMS backup") continue; // part of the Notification details form (saved with Save, needs a phone): settings-test.mjs
  if (label === "TextBee SMS enabled") continue; // writes TEXTBEE_ENABLED into backend/.env of the server under test: settings-test.mjs
  const was = (await s.getAttribute("aria-checked")) === "true";
  if (await s.isDisabled()) { check(`Switch "${label}" is usable`, false, "disabled"); continue; }
  await s.click({ timeout: 5000 });
  await page.waitForTimeout(900);
  const ok = await saveIfStaged();
  const now = (await s.getAttribute("aria-checked")) === "true";
  labels.push(`${label}:${was}->${now}`);
  check(`Switch "${label}" changes and saves`, ok && now === !was, `${was} -> ${now} saved=${ok}`);
}
{
  const s = page.getByRole("switch", { name: "Security Alerts", exact: true });
  await s.click();
  await page.waitForTimeout(900);
  await saveIfStaged();
  check(`Switch "Security Alerts" changes and saves`, (await s.getAttribute("aria-checked")) === "false" && (await api("/api/settings")).alerts.alerts_enabled === false);
}
const saved = await api("/api/settings");
const snapshot = (v) => JSON.stringify({ access: v.access, alerts: { ...v.alerts, levels: undefined, cooldown_seconds_range: undefined }, system: { ...v.system, restore_pending: undefined } });
const want = snapshot(saved);
const toasts = await page.locator(".am-toast").allInnerTexts();
check("Each change shows a Saved message", toasts.some((t) => /Saved:/.test(t)) && !toasts.some((t) => /Not saved/.test(t)), toasts.join(" | "));
const uiState = async () => JSON.stringify(await page.getByRole("switch").evaluateAll((xs) => xs.map((x) => x.getAttribute("aria-checked"))))
  + JSON.stringify(await Promise.all(DROPS.map((id) => page.locator(`[data-testid="${id}"]`).inputValue().catch(() => null))));
const uiBefore = await uiState();
await page.screenshot({ path: `${out}/1-after-changes.png` });

// ---- theme: local, works even offline later
await page.locator('[data-testid="st-theme"]').getByRole("radio", { name: "Light" }).click();
await page.waitForTimeout(500);

// ---- reload
await page.reload({ waitUntil: "load" });
await page.waitForTimeout(3500);
await expandAll();
check("After a browser reload the page shows the saved values", (await uiState()) === uiBefore, `${uiBefore} vs ${await uiState()}`);
check("Theme kept after reload", (await page.evaluate(() => document.documentElement.dataset.theme)) === "light");

// ---- stop the backend while the page is open
await stopBackend(be);
await page.waitForTimeout(8000);
const offSwitches = await page.getByRole("switch").evaluateAll((xs) => xs.map((x) => x.disabled));
check("Backend stopped: header says Backend Offline", (await header()) === "Backend Offline", await header());
check("Backend stopped: backend controls disabled with an explanation", offSwitches.every(Boolean)
  && /No answer from/.test(await page.locator('[data-testid="st-offline-help"]').innerText().catch(() => "")), JSON.stringify(offSwitches));
await page.locator('[data-testid="st-theme"]').getByRole("radio", { name: "Dark" }).click();
await page.waitForTimeout(400);
check("Theme still works while the backend is offline", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
await page.screenshot({ path: `${out}/2-backend-stopped.png` });

// ---- restart the backend on the same database
be = startBackend();
check("Backend restarts", await waitUp());
await page.waitForTimeout(14000);
check("Page reconnects by itself: System Online", (await header()).replace(" · recognition off", "") === "System Online", await header());
check("After the backend restart every setting is unchanged", snapshot(await api("/api/settings")) === want);
check("After the backend restart the page shows the saved values", (await uiState()) === uiBefore, `${uiBefore} vs ${await uiState()}`);
const after = { members: (await api("/api/members")).items.length, events: (await api("/api/events?limit=500")).items.length };
check("Existing members and security events are kept", after.members === before.members && after.events >= before.events, JSON.stringify({ before, after }));
await page.screenshot({ path: `${out}/3-after-restart.png` });
check("No page errors", errors.length === 0, errors.join(" | "));
console.log(JSON.stringify({ results, switches: labels, picked }, null, 1));
await browser.close();
await stopBackend(be);
