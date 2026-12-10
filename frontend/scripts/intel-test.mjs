/**
 * AI Security Intelligence on Page 4: end-to-end browser test against the REAL backend (headless Chromium).
 *
 * Backend data: backend/tests/seed_security_events.py (real AccessEngine fed with scripted observations).
 * Language model: backend/tests/mock_llm_server.py, a MOCK OpenAI-compatible server on 127.0.0.1 whose answers
 * start with "MOCK MODEL". The backend talks to it over real HTTP through the same client a real provider uses.
 *
 * Usage: node scripts/intel-test.mjs <baseUrl> <outDir>      (env SHS_TEST_TOKEN = admin token)
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--no-zygote"] });
const [base = "http://127.0.0.1:8000", out = "intel"] = process.argv.slice(2);
const TOKEN = process.env.SHS_TEST_TOKEN;
mkdirSync(out, { recursive: true });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
const results = [];
let shot = 0;
const snap = async (name) => page.screenshot({ path: `${out}/${String(++shot).padStart(2, "0")}-${name}.png` });
const check = (name, ok, detail = "") => results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
const apiGet = async (path) => (await page.request.get(base + path)).json();
const settle = (ms) => page.waitForTimeout(ms);
const dialog = () => page.locator('[role="dialog"]').last();
async function waitFor(fn, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await settle(300);
  }
  return false;
}

// the seed script recorded alerts without running the AI worker: the backend resumes those investigations on start
const resumed = await waitFor(async () => {
  const items = (await apiGet("/api/intel/investigations?limit=50")).items;
  return items.length > 0 && items.every((x) => x.status === "completed");
}, 25000);
const seeded = (await apiGet("/api/intel/investigations?limit=50")).items;
check("Interrupted investigations resume after a restart and complete", resumed, seeded.map((x) => x.status).join(","));
await page.goto(base + "/#/security-events", { waitUntil: "load" });
await settle(2500);
const analysis = await apiGet("/api/security/analysis?range=24h");
const top = analysis.findings[0];
check("Seeded data has a rule finding", !!top, analysis.findings.length);

await page.getByRole("button", { name: /View Details/ }).click();
await settle(800);
const nFindings = await dialog().locator("[data-finding]").count();
check("Findings dialog lists every rule finding", nFindings === analysis.findings.length, `${nFindings} vs ${analysis.findings.length}`);
const withInv = await dialog().locator('[data-testid="se-ai-inv"]').count();
const without = await dialog().locator('[data-testid="se-ai-none"]').count();
check("Every finding shows its investigation or an Investigate button", withInv + without === nFindings && withInv > 0, `${withInv}+${without} vs ${nFindings}`);
check("Reports panel is in the dialog", (await dialog().locator('[data-testid="se-reports"]').count()) === 1);
await snap("findings-before");

// re-run the top finding's investigation (this laptop: no admin token prompt)
const before = (await apiGet("/api/intel/investigations?limit=50")).items.filter((x) => x.fingerprint === top.fingerprint).length;
await dialog().locator("[data-finding]").first().getByRole("button", { name: /Investigate with AI|Re-run/ }).click();
const tok = page.locator("#am-token");
const asked = await waitFor(async () => (await tok.count()) > 0, 2500);
check("Investigating on this laptop needs no admin token", !asked);
if (asked) {
  await tok.fill(TOKEN);
  await page.locator('[role="dialog"]').last().getByRole("button", { name: /Continue|Use token|Save|OK/ }).first().click();
}
const first = () => page.locator('[role="dialog"]').filter({ has: page.locator("[data-finding]") }).locator("[data-finding]").first();
const done = await waitFor(async () => (await first().locator('[data-testid="se-ai-inv"][data-status="completed"]').count()) === 1, 25000);
check("Investigation completes", done);
const mineNow = async () => (await apiGet("/api/intel/investigations?limit=50")).items.filter((x) => x.fingerprint === top.fingerprint);
await waitFor(async () => { const m = await mineNow(); return m.length === before + 1 && m[0].status !== "running"; }, 20000);
const mine = await mineNow();
check("Re-run created a new investigation", mine.length === before + 1, `${before} -> ${mine.length}`);
const inv = mine[0];
check("Backend stored the investigation", inv && inv.status === "completed" && inv.model === "mock-model via 127.0.0.1", inv && `${inv.status} ${inv.model}`);
const panel = first().locator('[data-testid="se-ai-inv"]');
const summary = await panel.locator('[data-testid="se-ai-summary"]').innerText().catch(() => "");
check("UI shows the stored AI summary", inv && summary === inv.summary && summary.startsWith("MOCK MODEL"), summary);
check("UI shows model and status", (await panel.locator('[data-testid="se-ai-status"]').innerText()).includes("Explained by mock-model via 127.0.0.1"));
check("Risk is shown and not below the rule", inv && ["high", "medium", "low"].indexOf(inv.risk) <= ["high", "medium", "low"].indexOf(top.severity), inv && `${inv.risk} vs ${top.severity}`);
const srcItems = await panel.locator('[data-testid="se-ai-sources"] li').allInnerTexts();
check("Retrieved knowledge sources are listed", inv && srcItems.length === (inv.sources.items ?? []).length && srcItems.length > 0 && srcItems[0].includes("cited"), srcItems.join(" | "));
const cited = inv?.evidence?.cited_events ?? [];
check("Cited event exists and is offered", cited.length > 0 && (await panel.getByRole("button", { name: `#${cited[0]}` }).count()) === 1, cited);
check("Agent steps are listed", (await panel.locator("details summary").innerText()).includes("tool calls"));
await snap("findings-investigated");

// reports
await dialog().getByRole("button", { name: "Daily" }).click();
await settle(300);
const reportOk = await waitFor(async () => (await page.locator('[data-testid="se-report-text"]').count()) === 1 &&
  (await page.locator('[data-testid="se-report-text"]').innerText()).includes("MOCK MODEL report"), 15000);
check("Daily report is generated and shown", reportOk);
await snap("report");

// review
await panel.getByRole("button", { name: "Mark reviewed" }).click();
check("Mark reviewed", await waitFor(async () => (await panel.locator('[data-testid="se-ai-review"]').count()) === 1, 5000));
const after = (await apiGet(`/api/intel/investigations/${inv.id}`)).review_state;
check("Review state saved", after === "reviewed", after);

// card line, then the event detail of a cited event
await page.keyboard.press("Escape");
await settle(600);
if (top.severity !== "low") {
  const line = page.locator('[data-testid="se-ai-line"]');
  check("Card shows the AI investigation line", (await line.count()) === 1 && (await line.innerText()).toUpperCase().includes(inv.risk.toUpperCase()), await line.innerText().catch(() => ""));
}
await snap("card");
await page.goto(base + `/#/security-events?event=${cited[0]}`, { waitUntil: "load" });
await settle(2500);
const det = page.locator('[data-testid="se-detail"]');
check("Event detail shows the investigation for its finding", (await det.locator('[data-testid="se-ai-inv"]').count()) >= 1);
await snap("event-detail");
await page.setViewportSize({ width: 390, height: 844 });
await settle(800);
await snap("event-detail-mobile");
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
check("No horizontal overflow on a phone", !overflow);

// Settings: AI availability and the admin connection test
await page.setViewportSize({ width: 1920, height: 1080 });
await page.goto(base + "/#/settings", { waitUntil: "load" });
await settle(2500);
await page.locator('[data-testid="st-advanced-toggle"]').click(); // AI model is in Advanced Settings
await settle(1500);
const aiRow = page.locator('[data-testid="st-ai-model"]');
await aiRow.scrollIntoViewIfNeeded();
const aiText = await aiRow.innerText();
check("Settings shows model and provider kind", aiText.includes("mock-model") && aiText.includes("local server (this computer)"), aiText);
await aiRow.getByRole("button", { name: "Test" }).click();
if ((await page.locator("#am-token").count()) > 0) {
  await page.locator("#am-token").fill(TOKEN);
  await page.locator('[role="dialog"]').last().getByRole("button", { name: "Continue" }).click();
}
const tested = await waitFor(async () => (await page.locator('[data-testid="st-ai-test"]').count()) === 1, 10000);
check("Connection test runs and reports", tested && (await page.locator('[data-testid="st-ai-test"]').innerText()).includes("answered in"),
  tested ? await page.locator('[data-testid="st-ai-test"]').innerText() : "no result");
const kbText = await page.locator('[data-testid="st-kb"]').innerText();
check("Knowledge base row shows the index", /\d+ documents · \d+ chunks · hashed-tfidf-2048/.test(kbText), kbText);
await snap("settings-ai");

// secrets never reach the browser
const status = JSON.stringify(await apiGet("/api/intel/status"));
const html = await page.content();
check("API key never reaches the browser", !status.includes("sk-mock-test-key") && !html.includes("sk-mock-test-key"));

check("No page errors", errors.filter((e) => !/Failed to load resource/.test(e)).length === 0, errors.join(" | "));
console.log(JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
await browser.close();
