/**
 * Settings > WhatsApp / SMS > Configure in Chromium, against a real backend that uses the REAL Twilio transport.
 * Without a Twilio account (and, in the sandbox, without internet) every send must fail and say why: nothing may be
 * reported as sent or delivered. Usage: node scripts/notify-test.mjs <server.py> <outDir>
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, openSync, readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [SERVER, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = "http://127.0.0.1:8000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fd = openSync(`${out}/backend.log`, "w");
const be = spawn("python3", [SERVER], { env: process.env, stdio: ["ignore", fd, fd] });
for (let i = 0; i < 60; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch { /* starting */ } await sleep(250); }
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.error(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : String(detail).slice(0, 200)}`); };
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await fn(); if (v) return v; } catch { /* retry */ } await sleep(300); } return null; };
const TOKEN = "0123456789abcdef0123456789abcdef";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-zygote"] });
const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [], consoleText = [], bad = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => consoleText.push(m.text()));
page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) bad.push(`${r.status()} ${r.url()}`); });
try {
  await page.goto(`${base}/#/settings`, { waitUntil: "load" });
  await sleep(2500);
  await page.locator('[data-testid="st-notify-configure"]').click();
  await page.locator('[data-testid="notify-dialog"]').waitFor();
  check("Dialog shows both channels not ready, naming the missing values", /WhatsApp not ready \(TWILIO_ACCOUNT_SID/.test(await page.locator('[data-testid="n-channels"]').innerText()));
  await page.locator('[data-testid="n-test-sms"]').click();
  check("Test SMS without an account: 'Not sent: missing …', not a success", !!(await until(async () => /Not sent: missing TWILIO_ACCOUNT_SID/.test(await page.locator('[data-testid="n-test-sms-status"]').innerText()))));
  await page.locator('[data-testid="n-diagnose"]').click();
  check("Check set-up names the problem", !!(await until(async () => /PROBLEM\s+Twilio account:.*not set/s.test(await page.locator('[data-testid="n-checks"]').innerText()))));
  await page.locator('[data-testid="n-auth_token"]').fill("not-a-token");
  await page.locator('[data-testid="n-save"]').click();
  check("A malformed Auth Token is refused with the rule", !!(await until(async () => /32 hex characters/.test(await page.locator('[data-testid="n-error"]').innerText()))));
  await page.locator('[data-testid="n-account_sid"]').fill("AC" + "0".repeat(32));
  await page.locator('[data-testid="n-auth_token"]').fill(TOKEN);
  await page.locator('[data-testid="n-sms_from"]').fill("+15005550006");
  await page.locator('[data-testid="n-whatsapp_from"]').fill("whatsapp:+14155238886");
  await page.locator('[data-testid="n-homeowner_phone"]').fill("+91 98123 45678");
  await page.locator('[data-testid="n-save"]').click();
  check("Saved: both channels ready, prefix and spaces normalised", !!(await until(async () => /WhatsApp ready · SMS ready/.test(await page.locator('[data-testid="n-channels"]').innerText()))));
  const env = readFileSync(readFileSync(`${out}/backend.log`, "utf8").match(/env file: (\S+)/)[1], "utf8");
  check("Values written to the .env file", env.includes("TWILIO_WHATSAPP_FROM=+14155238886") && env.includes("HOMEOWNER_PHONE=+919812345678"));
  const cfg = await (await fetch(base + "/api/notifications/config")).text();
  check("The Auth Token is never returned or shown", !cfg.includes(TOKEN) && !(await page.content()).includes(TOKEN) && !consoleText.join(" ").includes(TOKEN));
  await page.locator('[data-testid="n-test-sms"]').click();
  const sms = await until(async () => { const t = await page.locator('[data-testid="n-test-sms-status"]').innerText(); return /Failed/.test(t) ? t : null; }, 30000);
  check("Real Test SMS (Twilio unreachable from here): reported as Failed with the reason", !!sms, sms);
  await page.locator('[data-testid="n-test-whatsapp"]').click();
  const wa = await until(async () => { const t = await page.locator('[data-testid="n-test-whatsapp-status"]').innerText(); return /Failed/.test(t) ? t : null; }, 30000);
  check("Real Test WhatsApp: reported as Failed with the reason", !!wa, wa);
  await sleep(3500);
  const hist = await page.locator('[data-testid="n-history"]').innerText();
  check("History lists both test messages as Failed, none as Sent or Delivered", (hist.match(/Failed/g) ?? []).length >= 2 && !/Delivered|Sent to Twilio/.test(hist), hist);
  check("Latest error is shown", /network error|could not be reached|URLError|Tunnel|refused/i.test(await page.locator('[data-testid="n-latest-error"]').innerText()),
    await page.locator('[data-testid="n-latest-error"]').innerText());
  await page.locator('[data-testid="n-diagnose"]').click();
  check("Check set-up reports Twilio unreachable", !!(await until(async () => /could not be reached/.test(await page.locator('[data-testid="n-checks"]').innerText()), 30000)));
  await page.screenshot({ path: `${out}/notify-dialog.png` });
  const toggle = page.getByRole("switch", { name: /Access granted/ });
  await toggle.click();
  check("An event toggle is saved in the backend", !!(await until(async () => (await (await fetch(base + "/api/settings")).json()).alerts.notify_access_granted === false)));
  check("No page errors or 5xx", errors.length === 0 && bad.length === 0, [...errors, ...bad].join(" | "));
} catch (e) {
  check("test run completed", false, String(e).slice(0, 300));
  await page.screenshot({ path: `${out}/crash.png` }).catch(() => {});
}
await b.close();
be.kill("SIGTERM");
await sleep(1500);
console.log(`notify-ui: PASS ${results.filter((r) => r.ok).length} / ${results.length}`);
