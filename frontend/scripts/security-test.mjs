/**
 * Security Events (Page 4) end-to-end browser test against the REAL backend (headless Chromium).
 *
 * The backend database is filled by backend/tests/seed_security_events.py: real AccessEngine, EventLog,
 * Notifier and SecurityAnalyzer fed with SCRIPTED recognizer observations (no camera, no face model).
 * Every value the page shows is compared with what the backend API returns.
 *
 * Usage:
 *   node scripts/security-test.mjs --make-jpeg <file>          writes a labelled TEST SNAPSHOT jpeg
 *   node scripts/security-test.mjs <baseUrl> <outDir>          runs the test (env SHS_TEST_TOKEN = admin token)
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote"],
});

if (process.argv[2] === "--make-jpeg") {
  const p = await browser.newPage();
  const b64 = await p.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 360;
    const g = c.getContext("2d");
    g.fillStyle = "#26324a";
    g.fillRect(0, 0, 320, 360);
    g.fillStyle = "#8ea4d2";
    g.beginPath();
    g.arc(160, 140, 70, 0, Math.PI * 2);
    g.fill();
    g.fillRect(70, 230, 180, 130);
    g.fillStyle = "#fff";
    g.font = "bold 26px sans-serif";
    g.textAlign = "center";
    g.fillText("TEST SNAPSHOT", 160, 40);
    g.font = "16px sans-serif";
    g.fillText("not a real camera image", 160, 66);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (const x of buf) s += String.fromCharCode(x);
    return btoa(s);
  });
  writeFileSync(process.argv[3], Buffer.from(b64, "base64"));
  await browser.close();
  process.exit(0);
}

const [base = "http://127.0.0.1:8000", out = "screenshots"] = process.argv.slice(2);
const TOKEN = process.env.SHS_TEST_TOKEN;
const BE_DIR = new URL("../../backend/", import.meta.url).pathname;
// a decision as the administrator makes it from WhatsApp: the signed link the alert carries (read from the backend's
// database by tests/issue_approval_links.py instead of from a phone) and the explicit POST with the admin token
const linksFor = (holdId, dataDir, dbFile, timeoutS) => JSON.parse(execFileSync("python3", ["tests/issue_approval_links.py", dataDir, dbFile, String(holdId), String(timeoutS)],
  { cwd: BE_DIR, env: process.env }).toString());
const answerByLink = (holdId, action, dataDir, dbFile, timeoutS, token) => {
  const act = action === "ALLOW" ? "approve" : "reject";
  return fetch(`${base}/api/approvals/${linksFor(holdId, dataDir, dbFile, timeoutS)[act]}`, { method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ action: act }) });
};

if (!TOKEN) throw new Error("set SHS_TEST_TOKEN");
mkdirSync(out, { recursive: true });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

const results = [];
let shot = 0;
const snap = async (name) => page.screenshot({ path: `${out}/${String(++shot).padStart(2, "0")}-${name}.png` });
const check = (name, ok, detail = "") => results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
const apiGet = async (path) => (await page.request.get(base + path)).json();
const apiAdmin = async (method, path, data) =>
  page.request.fetch(base + path, { method, data, headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" } });
const dialog = () => page.locator('[role="dialog"]').last();
const rowIds = async () => (await page.locator("tr.se-row").evaluateAll((rs) => rs.map((r) => Number(r.getAttribute("data-event-id")))));
const settle = (ms = 900) => page.waitForTimeout(ms);
const text = async (sel) => ((await page.locator(sel).first().textContent()) ?? "").trim();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function enterTokenIfAsked() {
  const tok = page.locator("#am-token");
  if (await tok.isVisible({ timeout: 2500 }).catch(() => false)) {
    await tok.fill(TOKEN);
    await page.getByRole("button", { name: "Continue" }).click();
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- open the page
await page.goto(`${base}/#/security-events`, { waitUntil: "load" });
await page.evaluate(() => localStorage.removeItem("shs.alerts.read"));
await page.reload({ waitUntil: "load" });
await settle(2500);
await snap("security-events");

check("Sidebar still has exactly six pages", (await page.locator("nav a").count()) === 6);
check("Security Events is highlighted in the sidebar", (await text('nav a[aria-current="page"]')) === "Security Events");

// ---------------------------------------------------------------- stat cards = /api/security/summary
const sum = await apiGet("/api/security/summary?range=24h");
const counts = {};
for (const k of ["total", "allowed", "denied", "hold", "suspicious"]) counts[k] = Number(await text(`[data-testid="se-count-${k}"]`));
check("Stat cards match the backend summary",
  same([counts.total, counts.allowed, counts.denied, counts.hold, counts.suspicious], [sum.total, sum.authorized, sum.denied, sum.hold, sum.suspicious]),
  JSON.stringify({ ui: counts, api: sum }));
const allowedPct = await text('[data-testid="se-stat-allowed"]');
check("Percentages are computed from backend counts", allowedPct.includes(`(${Math.round((sum.authorized / sum.total) * 100)}%)`), allowedPct);

// ---------------------------------------------------------------- table, pagination
const api1 = await apiGet("/api/security/events?range=24h&category=all&page=1&page_size=7");
check("Table rows are the backend's newest events", same(await rowIds(), api1.items.map((e) => e.id)), (await rowIds()).join(","));
check("'Showing' line uses the backend total", (await text('[data-testid="se-showing"]')) === `Showing 1–7 of ${api1.total} events`, await text('[data-testid="se-showing"]'));
await page.getByRole("button", { name: "Next page" }).click();
await settle();
const api2 = await apiGet("/api/security/events?range=24h&category=all&page=2&page_size=7");
check("Next page shows backend page 2", same(await rowIds(), api2.items.map((e) => e.id)));
await page.locator(".se-page", { hasText: "1" }).first().click();
await settle();

// ---------------------------------------------------------------- tabs
for (const [label, cat] of [["Access Decisions", "access"], ["Suspicious Activity", "suspicious"], ["Alerts", "alerts"], ["Notifications", "notifications"], ["All Events", "all"]]) {
  await page.getByRole("tab", { name: label }).click();
  await settle();
  const a = await apiGet(`/api/security/events?range=24h&category=${cat}&page=1&page_size=7`);
  check(`Tab "${label}" shows the backend's ${cat} events`, same(await rowIds(), a.items.map((e) => e.id)) && a.items.length > 0, `${a.total} events`);
  if (cat === "suspicious") await snap("suspicious-tab");
  if (cat === "notifications") {
    const t = await text("tbody");
    check("Notification history shows real delivery records", /Alert Not Sent/.test(t) && /Notification service not connected/.test(t), t.slice(0, 120));
  }
}

// ---------------------------------------------------------------- event type and severity filters
for (const [kind, sev] of [["unknown", ""], ["door", ""], ["", "critical"], ["denied", "warning"]]) {
  await page.locator('[data-testid="se-kind"]').selectOption(kind);
  await page.locator('[data-testid="se-severity"]').selectOption(sev);
  await settle();
  const k = await apiGet(`/api/security/events?range=24h&category=all&page=1&page_size=7${kind ? `&kind=${kind}` : ""}${sev ? `&severity=${sev}` : ""}`);
  check(`Filter type=${kind || "any"} severity=${sev || "any"} shows exactly the backend's events`, same(await rowIds(), k.items.map((e) => e.id)), `${k.total} events`);
}
await page.locator('[data-testid="se-kind"]').selectOption("");
await page.locator('[data-testid="se-severity"]').selectOption("");
await settle();

// ---------------------------------------------------------------- member filter + range
const ms = (await apiGet("/api/members")).items;
const rohan = ms.find((m) => m.name === "Rohan S");
await page.getByLabel("Member or visitor").selectOption(String(rohan.id));
await settle();
const ar = await apiGet(`/api/security/events?range=24h&category=all&member=${rohan.id}&page=1&page_size=7`);
check("Member filter shows only that member's records", same(await rowIds(), ar.items.map((e) => e.id)) && ar.items.every((e) => e.member_id === rohan.id), `${ar.total} for Rohan`);
await page.getByLabel("Member or visitor").selectOption("unknown");
await settle();
const au = await apiGet(`/api/security/events?range=24h&category=all&member=unknown&page=1&page_size=7`);
check("'Unknown visitors' filter matches backend", same(await rowIds(), au.items.map((e) => e.id)) && au.total > 0, `${au.total} unknown`);
await page.getByLabel("Member or visitor").selectOption("");
await page.getByLabel("Time range").selectOption("7d");
await settle(1200);
const s7 = await apiGet("/api/security/summary?range=7d");
check("Time range re-fetches the summary", Number(await text('[data-testid="se-count-total"]')) === s7.total);
await page.getByLabel("Time range").selectOption("24h");
await settle(1200);

// ---------------------------------------------------------------- AI analysis
const an = await apiGet("/api/security/analysis?range=24h");
check("Analysis threat level is the backend's", (await text('[data-testid="se-threat"]')) === an.threat_level.toUpperCase(), `${an.threat_level}`);
check("Top finding shown with its explanation", (await text('[data-testid="se-ai-top"]')).includes(an.findings[0].title) && (await text('[data-testid="se-ai-top"]')).includes("unrecognised faces"));
await page.getByRole("button", { name: "View Details" }).click();
await settle();
await snap("analysis-details");
const kinds = await dialog().locator("[data-finding]").evaluateAll((xs) => xs.map((x) => x.getAttribute("data-finding")));
check("Details list every backend finding", same(kinds, an.findings.map((f) => f.kind)), kinds.join(","));
check("Each finding explains why it was flagged", (await dialog().locator("text=Why it was flagged:").count()) === an.findings.length);
// open evidence from the burst finding
await dialog().locator('[data-finding="repeated_denied"] button').first().click();
await settle(1200);
const det1 = await text('[data-testid="se-detail"]');
check("Evidence opens the event with its explanation", /Repeated failed access attempts/.test(det1) && /below the uncertain threshold/.test(det1), det1.slice(0, 160));
check("Snapshot recorded with the unknown face is shown", (await dialog().locator('img[alt^="Camera snapshot"]').count()) === 1);
await snap("event-detail-flagged");
await page.keyboard.press("Escape");
await settle(400);

// ---------------------------------------------------------------- HOLD resolution (approve)
await page.getByRole("tab", { name: "Access Decisions" }).click();
await settle();
const access = (await apiGet("/api/security/events?range=24h&category=access&page=1&page_size=20")).items;
const holds = access.filter((e) => e.data.outcome === "HOLD" && e.hold_state === "pending");
check("Two pending HOLDs are listed", holds.length === 2 && (await page.locator(".se-pending").count()) >= 2, holds.length);
const approve = holds.find((e) => e.member_id === rohan.id);
await page.locator(`tr[data-event-id="${approve.id}"]`).click();
await settle();
await snap("hold-detail");
check("HOLD detail: WAITING FOR ADMIN APPROVAL VIA WHATSAPP, no Allow / Deny buttons", (await dialog().getByRole("button", { name: /^(Allow|Deny)$/ }).count()) === 0
  && /WAITING FOR ADMIN APPROVAL VIA WHATSAPP/.test(await text('[data-testid="se-waiting"]')));
check("The old direct route is closed, also with the admin token", (await apiAdmin("POST", `/api/access/holds/${approve.data.id}/resolve`, { action: "ALLOW" })).status() === 410);
await answerByLink(approve.data.id, "ALLOW", process.env.SHS_DATA_DIR, `${process.env.SHS_DATA_DIR}/shs.db`, 600, TOKEN);
await settle(1500);
const ch = await apiGet(`/api/security/events/${approve.id}`);
check("Approval recorded by AccessEngine (HOLD -> MANUAL ALLOW)", ch.decision.hold_state === "resolved" && ch.chain.at(-1).outcome === "ALLOW" && ch.chain.at(-1).kind === "MANUAL",
  ch.chain.map((c) => `${c.outcome}/${c.kind}`).join(" -> "));
check("Virtual door unlocked through AccessEngine", ch.door.some((e) => e.data.state === "UNLOCKED"));
check("Detail shows the decision history", /Decision history/.test(await text('[data-testid="se-detail"]')));
await page.keyboard.press("Escape");
await settle(400);

// ---------------------------------------------------------------- HOLD with Manual Override off: deny only
await apiAdmin("PATCH", "/api/access/settings", { manual_override_enabled: false });
await settle(1200);
const deny = holds.find((e) => e.id !== approve.id);
await page.locator(`tr[data-event-id="${deny.id}"]`).click();
await settle();
const refused = await answerByLink(deny.data.id, "ALLOW", process.env.SHS_DATA_DIR, `${process.env.SHS_DATA_DIR}/shs.db`, 600, TOKEN);
check("Manual Override off: backend refuses ALLOW", refused.status === 409, `HTTP ${refused.status}`);
await answerByLink(deny.data.id, "DENY", process.env.SHS_DATA_DIR, `${process.env.SHS_DATA_DIR}/shs.db`, 600, TOKEN);
await settle(1500);
const ch2 = await apiGet(`/api/security/events/${deny.id}`);
check("Deny recorded by AccessEngine", ch2.chain.at(-1).outcome === "DENY" && ch2.chain.at(-1).kind === "MANUAL");
await page.keyboard.press("Escape");
await apiAdmin("PATCH", "/api/access/settings", { manual_override_enabled: true });
await settle(800);

// ---------------------------------------------------------------- live update
await page.getByRole("tab", { name: "All Events" }).click();
await settle();
const unlock = await apiAdmin("POST", "/api/access/manual-unlock", { note: "browser test live update" });
await settle(2500);
const top = (await apiGet("/api/security/events?range=24h&category=all&page=1&page_size=7")).items;
check("New records appear without reloading", unlock.ok() && same(await rowIds(), top.map((e) => e.id)) && /Manual Override Unlock|Door Unlocked/.test(await text("tbody")));

// ---------------------------------------------------------------- export
const filter = await apiGet("/api/security/events?range=24h&category=all&page=1&page_size=1");
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export" }).click()]);
const csv = readFileSync(await dl.path(), "utf8").trim().split("\n");
check("Export downloads the filtered events as CSV", csv[0].startsWith("id,time,type,severity") && csv.length - 1 === filter.total, `${csv.length - 1} rows, api total ${filter.total}`);

// ---------------------------------------------------------------- bell
const alerts = (await apiGet("/api/security/events?range=30d&category=alerts&page=1&page_size=8")).items;
const badge = await text('[data-testid="bell-count"]');
check("Bell count = real unread backend alerts", badge === (alerts.length > 9 ? "9+" : String(alerts.length)), `${badge} vs ${alerts.length}`);
await page.locator('button[aria-label^="Notifications"]').click();
await settle(500);
const listed = await page.locator("[data-alert-id]").evaluateAll((xs) => xs.map((x) => Number(x.getAttribute("data-alert-id"))));
check("Bell lists the backend's alerts, no preview items", same(listed, alerts.map((a) => a.id)) && (await page.locator('[role="dialog"] .preview-chip').count()) === 0);
await snap("bell-open");

await page.locator("nav a", { hasText: "Dashboard" }).click();
await settle(3000);
await page.locator('button[aria-label^="Notifications"]').click();
await settle(500);
await snap("dashboard-bell");
const target = alerts.find((a) => a.type === "security_alert") ?? alerts[0];
await page.locator(`[data-alert-id="${target.id}"]`).click();
await settle(1800);
check("Bell entry opens that event on Security Events (from Dashboard)",
  (await text('nav a[aria-current="page"]')) === "Security Events" && (await page.locator('[data-testid="se-detail"]').count()) === 1 &&
  (await text('[data-testid="se-detail"]')).includes(`event #${target.id}`), target.id);
await snap("bell-opened-event");
await page.keyboard.press("Escape");
await settle(400);
const afterOne = await text('[data-testid="bell-count"]');
check("Opened alert is marked read", Number(afterOne || 0) === Math.min(alerts.length, 9) - 1 || afterOne === "9+", afterOne);
await page.locator('button[aria-label^="Notifications"]').click();
await page.getByRole("button", { name: "Mark all as read" }).click();
await page.keyboard.press("Escape");
await page.reload({ waitUntil: "load" });
await settle(2000);
check("Read state survives a reload", (await page.locator('[data-testid="bell-count"]').count()) === 0);

// ---------------------------------------------------------------- other pages
await page.locator("nav a", { hasText: "Live Monitoring" }).click();
await settle(3000);
await snap("live-monitoring");
await page.locator("nav a", { hasText: "Security Events" }).click();
await settle(2000);
await snap("security-events-final");

check("No page errors", errors.filter((e) => !/Failed to load resource/.test(e)).length === 0, errors.join(" | "));
console.log(JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
await browser.close();
