/**
 * SHS_LOOPBACK_TRUSTED=0 (every request needs the admin token, as on a phone). Real backend, seeded DB.
 * Usage: node scripts/strict-test.mjs <baseUrl> <outDir>   (env SHS_TEST_TOKEN)
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--no-zygote"] });
const [base, out = "strict"] = process.argv.slice(2);
const TOKEN = process.env.SHS_TEST_TOKEN;
mkdirSync(out, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
const results = [];
const check = (name, ok, detail = "") => results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
const settle = (ms) => page.waitForTimeout(ms);
const authed = (p) => page.request.get(base + p, { headers: { Authorization: `Bearer ${TOKEN}` } }).then((r) => r.json());

check("Reading without the token is refused", (await page.request.get(base + "/api/members")).status() === 401);
await page.goto(base + "/#/dashboard", { waitUntil: "load" });
await settle(2500);
const asked = (await page.locator("#am-token").count()) === 1;
check("The page asks for the admin token once", asked && (await page.locator("#am-token").count()) === 1);
await page.locator("#am-token").fill(TOKEN);
await page.getByRole("button", { name: "Continue" }).click();
await settle(3000);
const total = (await authed("/api/dashboard/summary?range=today")).access?.total ?? null; // Total Events = today's attempts
const shown = await page.locator('[data-testid="dash-total"]').innerText().catch(() => "");
check("Dashboard shows real counts after the token", total !== null && shown === String(total), `${shown} vs ${total}`);
await page.screenshot({ path: `${out}/dashboard.png` });

await page.locator("nav a", { hasText: "Security Events" }).click();
await settle(3000);
const api = await authed("/api/security/events?range=24h&category=all&page_size=7");
check("Security Events loads with the token", (await page.locator('[data-testid="se-showing"]').innerText()).includes(`of ${api.total} events`));
const withSnap = api.items.find((e) => e.has_snapshot) ?? (await authed("/api/security/events?range=all&category=suspicious&page_size=50")).items.find((e) => e.has_snapshot);
if (withSnap) {
  await page.goto(base + `/#/security-events?event=${withSnap.id}`, { waitUntil: "load" });
  await settle(3000);
  const src = await page.locator('[data-testid="se-detail"] img').first().getAttribute("src").catch(() => null);
  const ok = await page.locator('[data-testid="se-detail"] img').first().evaluate((i) => i.complete && i.naturalWidth > 0).catch(() => false);
  check("Snapshot loads with the token (blob URL)", ok && src?.startsWith("blob:"), src);
}
await page.keyboard.press("Escape");
await settle(500);
await page.locator("nav a", { hasText: "Access Management" }).click();
await settle(2500);
check("Access Management lists members", (await page.locator("[data-member-id]").count()) === (await authed("/api/members")).items.length);
const log = await page.request.get(base + "/api/system/logs", { headers: { Authorization: `Bearer ${TOKEN}` } }).then((r) => r.json());
check("No failed WebSocket attempts (wrong-token warnings)", !log.system.some((e) => e.message.includes("wrong admin tokens")));
check("Token not in the page", !(await page.content()).includes(TOKEN));
console.log(JSON.stringify({ results }, null, 1));
await browser.close();
