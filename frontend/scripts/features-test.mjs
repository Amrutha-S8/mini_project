/**
 * New Page 3 / 4 / 5 / 6 controls in Chromium against the real backend on a seeded database
 * (tests/seed_security_events.py: real AccessEngine decisions from scripted observations). Each UI action is checked
 * in the backend API. The backend is started and stopped here.
 * Usage: node scripts/features-test.mjs <backendDir> <dataDir> <outDir>
 */
import { createRequire } from "node:module";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, openSync, rmSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [BE, DATA, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
rmSync(DATA, { recursive: true, force: true });
const base = "http://127.0.0.1:8000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = { ...process.env, SHS_DATA_DIR: DATA, SHS_HOLD_TIMEOUT_S: "600" };
const ADMIN_TOKEN = "features-test-admin-" + Math.random().toString(36).slice(2, 14);
env.SHS_ADMIN_TOKEN = ADMIN_TOKEN; // visitor decisions need it, also on this laptop
execFileSync("python3", ["tests/seed_security_events.py"], { cwd: BE, env, stdio: "ignore" });
const fd = openSync(`${out}/backend.log`, "a");
const be = spawn("python3", ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"], { cwd: BE, env, stdio: ["ignore", fd, fd] });
for (let i = 0; i < 60; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch { /* starting */ } await sleep(250); }
const api = async (p) => (await fetch(base + p)).json();
const BE_DIR = BE;
// a decision as the administrator makes it from WhatsApp: the signed link the alert carries (read from the backend's
// database by tests/issue_approval_links.py instead of from a phone) and the explicit POST with the admin token
const linksFor = (holdId, dataDir, dbFile, timeoutS) => JSON.parse(execFileSync("python3", ["tests/issue_approval_links.py", dataDir, dbFile, String(holdId), String(timeoutS)],
  { cwd: BE_DIR, env: process.env }).toString());
const answerByLink = (holdId, action, dataDir, dbFile, timeoutS, token) => {
  const act = action === "ALLOW" ? "approve" : "reject";
  return fetch(`${base}/api/approvals/${linksFor(holdId, dataDir, dbFile, timeoutS)[act]}`, { method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ action: act }) });
};

// a change from this laptop (no admin token here); stands in for the WhatsApp link, which calls the same AccessEngine resolve
const apiAdmin = (method, p, data) => fetch(base + p, { method, headers: { "content-type": "application/json", origin: base }, body: JSON.stringify(data) });
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 240) });
  console.error(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : String(detail).slice(0, 200)}`);
};
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-zygote"] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [], bad = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) bad.push(`${r.status()} ${r.url()}`); });
const go = async (label) => { await page.locator("nav a", { hasText: label }).first().click(); await sleep(2500); };
const dlg = () => page.locator('[role="dialog"][aria-modal="true"]').last();
try {
  // ---------------------------------------------------------------- Page 3
  await page.goto(`${base}/#/access-management`, { waitUntil: "load" });
  await sleep(3000);
  const members = (await api("/api/members")).items;
  const m = members.find((x) => x.active);
  await page.getByRole("button", { name: `Actions for ${m.name}` }).click();
  await page.getByRole("menuitem", { name: "Access & schedule" }).click();
  await sleep(1500);
  const hist = (await api(`/api/access/decisions?member_id=${m.id}&limit=20`)).items;
  const shown = await page.locator('[data-testid="member-history"] li').count();
  check("Access dialog: this member's history comes from the backend", hist.length ? shown === hist.length : (await page.locator('[data-testid="member-history-empty"]').count()) === 1, `${shown} vs ${hist.length}`);
  await page.getByRole("switch", { name: "Member active" }).uncheck();
  await page.getByRole("checkbox", { name: "Limit to a schedule" }).check();
  await page.locator("label.am-day", { hasText: "Sun" }).click(); // the day chips are the visible controls
  await page.locator("label.am-day", { hasText: "Sat" }).click();
  await page.getByLabel("Start time").fill("08:00");
  await page.getByLabel("End time").fill("20:00");
  check("Access dialog: the schedule summary follows the choices", /Mon, Tue, Wed, Thu, Fri, 08:00–20:00/.test(await page.locator('[data-testid="schedule-summary"]').innerText()));
  await page.screenshot({ path: `${out}/p3-access-dialog.png` });
  await page.getByRole("button", { name: "Save access" }).click();
  await sleep(1500);
  const m2 = (await api("/api/members")).items.find((x) => x.id === m.id);
  check("Deactivate + schedule saved in the database", m2.active === false && JSON.stringify(m2.schedule) === JSON.stringify({ days: [0, 1, 2, 3, 4], start: "08:00", end: "20:00" }), JSON.stringify(m2));
  check("The card shows Deactivated", (await page.locator(`[data-member-id="${m.id}"] [data-testid="member-access-state"]`).innerText()) === "Deactivated");
  // invalid schedule is blocked in the UI (the backend refuses it too: tests/test_security_monitor.py)
  await page.getByRole("button", { name: `Actions for ${m.name}` }).click();
  await page.getByRole("menuitem", { name: "Access & schedule" }).click();
  await sleep(800);
  await page.getByLabel("End time").fill("08:00");
  check("Start = end is refused before saving", await page.getByRole("button", { name: "Save access" }).isDisabled() && /must differ/.test(await page.locator('[data-testid="schedule-summary"]').innerText()));
  await page.getByRole("switch", { name: "Member active" }).check();
  await page.getByRole("checkbox", { name: "Limit to a schedule" }).uncheck();
  await page.getByRole("button", { name: "Save access" }).click();
  await sleep(1500);
  const m3 = (await api("/api/members")).items.find((x) => x.id === m.id);
  check("Reactivate + schedule removed", m3.active === true && m3.schedule === null, JSON.stringify(m3));
  // pending approvals
  const pending = (await api("/api/access/decisions?pending_holds=true")).items;
  await page.locator('[data-testid="am-pending"]').click();
  await sleep(1200);
  check("Pending approvals lists the backend's pending HOLDs", (await page.locator("[data-hold-id]").count()) === pending.length && pending.length > 0, `${pending.length}`);
  await page.screenshot({ path: `${out}/p3-pending.png` });
  const h = pending[0];
  check("Pending approvals are read-only: WAITING FOR ADMIN APPROVAL VIA WHATSAPP, no Approve / Reject",
    (await page.locator(`[data-hold-id="${h.id}"]`).getByRole("button").count()) === 0
    && /WAITING FOR ADMIN APPROVAL VIA WHATSAPP/.test(await page.locator(`[data-hold-id="${h.id}"]`).innerText()));
  await answerByLink(h.id, "DENY", DATA, `${DATA}/shs.db`, 600, ADMIN_TOKEN);
  await sleep(1500);
  const after = (await api("/api/access/decisions?pending_holds=true")).items;
  check("Deny resolves the HOLD through AccessEngine (recorded, no longer pending)", !after.some((x) => x.id === h.id)
    && (await api("/api/access/decisions?limit=50")).items.some((d) => d.parent_id === h.id && d.outcome === "DENY" && d.kind === "MANUAL"));
  await page.keyboard.press("Escape");

  // ---------------------------------------------------------------- Page 5
  await go("Analytics");
  const a7 = await api("/api/analytics?range=7d");
  check("Monitoring strip shows tampering, camera and recognition figures from the backend", (await page.locator('[data-testid="an-tamper"]').innerText()) === String(a7.tamper.total)
    && (await page.locator('[data-testid="an-recognized"]').innerText()) === String(a7.recognition.recognized), JSON.stringify({ t: a7.tamper.total, r: a7.recognition.recognized }));
  const [pdf] = await Promise.all([page.waitForEvent("download"), page.locator('[data-testid="an-pdf"]').click()]);
  const pdfPath = `${out}/analytics.pdf`;
  await pdf.saveAs(pdfPath);
  const head = (await import("node:fs")).readFileSync(pdfPath).subarray(0, 8).toString();
  check("PDF button downloads a real PDF report", head.startsWith("%PDF-1.4") && /analytics-7d-.*\.pdf/.test(pdf.suggestedFilename()), pdf.suggestedFilename());
  // unknown visitors and filters: every figure is compared with the API called with the same parameters
  check("Unknown visitors figure matches the backend", (await page.locator('[data-testid="an-unknown-visits"]').innerText()) === String(a7.unknown_visitors.visits)
    && a7.unknown_visitors.visits <= a7.unknown_visitors.attempts, JSON.stringify(a7.unknown_visitors));
  const kpiTotal = async () => (await page.locator('[data-testid="an-basis"]').innerText()).match(/^(\d+) recorded/)?.[1] ?? "0";
  await page.locator('[data-testid="an-f-outcome"]').selectOption("suspicious");
  await sleep(2000);
  const aS = await api("/api/analytics?range=7d&outcome=suspicious");
  check("Outcome filter: the page shows the backend's filtered count", (await kpiTotal()) === String(aS.totals.total) && aS.totals.total === aS.totals.suspicious && aS.totals.total < a7.totals.total,
    `${await kpiTotal()} vs ${aS.totals.total}/${a7.totals.total}`);
  await page.locator('[data-testid="an-f-outcome"]').selectOption("");
  const fm = a7.members.find((x) => x.member_id);
  await page.locator('[data-testid="an-f-member"]').selectOption(String(fm.member_id));
  await sleep(2000);
  const aM = await api(`/api/analytics?range=7d&member=${fm.member_id}`);
  check("Member filter: only that member's attempts", (await kpiTotal()) === String(aM.totals.total) && aM.members.length === 1 && aM.members[0].member_id === fm.member_id,
    `${await kpiTotal()} vs ${aM.totals.total} · ${aM.members.length} rows`);
  await page.locator('[data-testid="an-f-member"]').selectOption("");
  await page.locator('[data-testid="an-f-q"]').fill("zz-no-such-text");
  await sleep(2500);
  check("Search filter: no match shows the empty state, not stale data", (await kpiTotal()) === "0" && (await api("/api/analytics?range=7d&q=zz-no-such-text")).totals.total === 0,
    await page.locator('[data-testid="an-basis"]').innerText());
  await page.screenshot({ path: `${out}/p5-filters.png` });
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await sleep(2000);
  check("Clear restores the full report", (await kpiTotal()) === String((await api("/api/analytics?range=7d")).totals.total));
  await page.locator('[data-testid="an-custom"]').click();
  await sleep(600);
  await page.screenshot({ path: `${out}/p5-custom-dialog.png` });
  const applied = await page.getByRole("button", { name: /Apply|Show/ }).first().click().then(() => true, () => false);
  await sleep(2500);
  check("Custom range applies and the report covers the chosen window", applied && (await page.locator('[data-testid="an-custom"]').getAttribute("aria-checked")) === "true"
    && /recorded access attempt|No access attempts/.test(await page.locator('[data-testid="an-basis"]').innerText()), await page.locator('[data-testid="an-basis"]').innerText());
  await page.screenshot({ path: `${out}/p5-analytics.png` });

  // ---------------------------------------------------------------- Page 4
  await go("Security Events");
  await page.locator("tr[data-event-id]").first().click();
  await sleep(1500);
  const [ipdf] = await Promise.all([page.waitForEvent("download"), page.locator('[data-testid="se-incident-pdf"]').click()]);
  check("Incident report (PDF) downloads for the open event", /^incident-\d+\.pdf$/.test(ipdf.suggestedFilename()), ipdf.suggestedFilename());
  await page.keyboard.press("Escape");

  // ---------------------------------------------------------------- Page 6
  await go("Settings");
  // the technical values live in Advanced Settings (collapsed by default)
  await page.locator('[data-testid="st-advanced-toggle"]').click();
  await sleep(1200);
  await page.locator('[data-testid="st-sys-recognized_at_similarity-select"]').scrollIntoViewIfNeeded();
  await page.locator('[data-testid="st-sys-recognized_at_similarity-select"]').selectOption("0.55");
  await sleep(1500);
  await page.locator('[data-testid="st-sys-hold_timeout_s-select"]').selectOption("300");
  await sleep(1500);
  const sys = (await api("/api/settings")).system;
  check("Recognition threshold and HOLD timeout saved through the backend", sys.recognized_at_similarity === 0.55 && sys.hold_timeout_s === 300, JSON.stringify(sys));
  const [bk] = await Promise.all([page.waitForEvent("download"), page.locator('[data-testid="st-backup-btn"]').click()]);
  const bkPath = `${out}/backup.db`;
  await bk.saveAs(bkPath);
  const bhead = (await import("node:fs")).readFileSync(bkPath).subarray(0, 15).toString();
  check("Backup downloads a SQLite database", bhead === "SQLite format 3", bhead);
  await page.locator('[data-testid="st-restore-input"]').setInputFiles(bkPath);
  await sleep(2000);
  check("Restore validates the file and stages it for the next start", (await api("/api/settings")).system.restore_pending === true
    && /Restore staged/.test(await page.locator('[data-testid="st-backup"]').innerText()));
  await page.getByRole("button", { name: "Cancel restore" }).click();
  await sleep(1500);
  check("Cancel restore", (await api("/api/settings")).system.restore_pending === false);
  await page.locator('[data-testid="st-restore-input"]').setInputFiles({ name: "notes.db", mimeType: "application/octet-stream", buffer: Buffer.from("not a database") });
  await sleep(1500);
  check("A non-database file is refused with a message", /Restore refused: not a SQLite database/.test((await page.locator(".am-toast").allInnerTexts()).join(" | ")));
  await page.screenshot({ path: `${out}/p6-settings.png` });
  // homeowner profile: saved in the database and shown in the sidebar at once
  await page.locator('[data-testid="st-profile-edit"]').scrollIntoViewIfNeeded();
  await page.locator('[data-testid="st-profile-edit"]').click();
  await sleep(800);
  await page.getByLabel("Your name (shown in the sidebar)").fill("Test Homeowner");
  await page.getByLabel("Home name or address").fill("12 Lake Road");
  await page.getByRole("button", { name: "Save profile" }).click();
  await sleep(1500);
  const prof = await api("/api/profile");
  check("Profile saved in the database", prof.name === "Test Homeowner" && prof.home === "12 Lake Road", JSON.stringify(prof));
  check("Sidebar and Settings show the new name", /Test Homeowner/.test(await page.locator('[data-testid="sidebar-profile"]').innerText())
    && /Test Homeowner · 12 Lake Road/.test(await page.locator('[data-testid="st-profile"]').innerText()), await page.locator('[data-testid="sidebar-profile"]').innerText());
  await page.reload({ waitUntil: "load" });
  await sleep(3000);
  check("Profile name still shown after a reload", /Test Homeowner/.test(await page.locator('[data-testid="sidebar-profile"]').innerText()));
  // AI settings (Advanced Settings): status from the backend; a bad address is refused with a message and nothing changes
  await page.locator('[data-testid="st-advanced-toggle"]').click();
  await sleep(1500);
  await page.locator('[data-testid="st-ai-configure"]').scrollIntoViewIfNeeded();
  await page.locator('[data-testid="st-ai-configure"]').click();
  await sleep(1200);
  const llm = await api("/api/intel/config");
  check("AI dialog shows the backend's state (off, no key)", llm.status.configured === false && llm.api_key_set === false
    && /off \(rule-based summaries\)/.test(await page.locator('[data-testid="ai-status"]').innerText()), await page.locator('[data-testid="ai-status"]').innerText());
  await page.getByLabel("Address (base URL)").fill("ftp://example.invalid");
  await page.getByLabel("Model", { exact: true }).fill("llama3.1");
  await page.getByRole("button", { name: "Save and test" }).click();
  await sleep(1200);
  check("An invalid AI address is refused with a message and nothing is saved", /must start with http/.test(await dlg().locator('[role="alert"]').innerText())
    && (await api("/api/intel/config")).status.configured === false);
  await page.screenshot({ path: `${out}/p6-ai-dialog.png` });
  await dlg().locator("button.am-btn", { hasText: "Close" }).click();
  await sleep(500);
  check("AI dialog closes", (await page.locator('[data-testid="ai-dialog"]').count()) === 0);
  check("No 5xx and no page errors", bad.length === 0 && errors.length === 0, [...bad, ...errors].join(" | "));
} catch (e) {
  check("test run completed", false, String(e).slice(0, 300));
  await page.screenshot({ path: `${out}/crash.png` }).catch(() => {});
}
console.log(JSON.stringify({ results }, null, 1));
await browser.close();
be.kill("SIGTERM");
setTimeout(() => be.kill("SIGKILL"), 3000);
await sleep(3500);
