/**
 * Settings > Notifications against a real backend that uses the REAL MSG91 and SMTP code (no fakes).
 * Without an MSG91 account or mail server (and, in the sandbox, without internet) every send must fail and say why:
 * nothing may be reported as submitted or delivered. Saved values must survive a backend restart.
 * Usage: node scripts/notify-test.mjs <notify_ui_server.py> <outDir>
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, openSync, readFileSync, rmSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [SERVER, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = "http://127.0.0.1:8000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DIR = `${out}/data`;
rmSync(DIR, { recursive: true, force: true });
const env = { ...process.env };
delete env.SHS_ADMIN_TOKEN;
delete env.SHS_PUBLIC_BASE_URL;
const startBackend = async () => {
  const fd = openSync(`${out}/backend.log`, "a");
  const p = spawn("python3", [SERVER, DIR, "real"], { env, stdio: ["ignore", fd, fd] });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch { /* starting */ } await sleep(250); }
  return p;
};
const stopBackend = async (p) => { p.kill("SIGTERM"); for (let i = 0; i < 40 && p.exitCode === null; i++) await sleep(250); };
let be = await startBackend();
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.error(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : String(detail).slice(0, 200)}`); };
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await fn(); if (v) return v; } catch { /* retry */ } await sleep(300); } return null; };
const AUTHKEY = "421337AbCdEfGhIjKlMnOpQr1";
const PASSWORD = "abcd efgh ijkl mnop";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-zygote"] });
const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [], consoleText = [], bad = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => consoleText.push(m.text()));
page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) bad.push(`${r.status()} ${r.url()}`); });
const tid = (id) => page.locator(`[data-testid="${id}"]`);
const toasts = async () => (await page.locator(".am-toast").allInnerTexts()).join(" ");
try {
  await page.goto(`${base}/#/settings`, { waitUntil: "load" });
  await sleep(2500);
  await tid("st-notify-configure").click(); // Notifications card -> More settings, notification details
  await sleep(1300);
  check("Not connected: one plain line, Send Test off", /^Notification service needs to be connected\./.test(await tid("st-n-status").innerText()) && (await tid("st-n-test").isDisabled()));
  await page.locator("#st-n-name").fill("Asha");
  await page.locator("#st-n-phone").fill("9812345678");
  await page.locator("#st-n-email").fill("asha@example.com");
  await tid("st-n-method").getByRole("radio", { name: "SMS + Email" }).click();
  await tid("st-n-save").click();
  await sleep(1200);
  await tid("st-n-connect").click();
  await sleep(1500);
  check("Advanced: SMS and Email not connected", /SMS \(MSG91\): Not connected · Email: Not connected/.test(await tid("st-c-state").innerText()));
  await tid("st-c-smtp_port").fill("99999");
  await tid("st-c-save").click();
  check("An impossible SMTP port is refused with the reason", !!(await until(async () => /Not saved: .*port/i.test(await toasts()))), await toasts());
  await tid("st-c-smtp_port").fill("");
  await tid("st-c-msg91_authkey").fill(AUTHKEY);
  await tid("st-c-msg91_template_id").fill("65a1b2c3d4e5f60718293a4b");
  await tid("st-c-smtp_host").fill("smtp.gmail.com");
  await tid("st-c-smtp_user").fill("asha.alerts@gmail.com");
  await tid("st-c-smtp_password").fill(PASSWORD);
  await tid("st-c-smtp_from").fill("asha.alerts@gmail.com");
  await tid("st-c-save").click();
  check("Saved: both services ready (not yet tested)", !!(await until(async () => /SMS \(MSG91\): Saved, not tested yet · Email: Saved, not tested yet/.test(await tid("st-c-state").innerText()))),
    await tid("st-c-state").innerText().catch(() => ""));
  const envText = readFileSync(readFileSync(`${out}/backend.log`, "utf8").match(/env file: (\S+)/)[1], "utf8");
  check("Values written to the .env file", envText.includes(`MSG91_AUTHKEY=${AUTHKEY}`) && /SMTP_HOST=smtp\.gmail\.com/.test(envText) && /SMTP_PORT=587/.test(envText));
  const cfg = await (await fetch(base + "/api/notifications/config")).text();
  check("The auth key and SMTP password are never returned or shown", !cfg.includes(AUTHKEY) && !cfg.includes(PASSWORD)
    && !(await page.content()).includes(AUTHKEY) && !(await page.content()).includes(PASSWORD) && !consoleText.join(" ").includes(AUTHKEY));
  check("Webhook explained as off without a public https address", /public https address/.test(await tid("st-c-webhook").innerText()));
  await tid("st-c-check-email").click();
  const chk = await until(async () => { const t = await tid("st-c-check").innerText(); return /problem/.test(t) ? t : null; }, 40000);
  check("Check email server (unreachable from here): a plain problem, nothing sent", !!chk, chk);
  await tid("st-n-test").click();
  const t = await until(async () => { const x = await toasts(); return /Test SMS failed/.test(x) && /Test Email failed/.test(x) ? x : null; }, 60000);
  check("Real Send Test Message (MSG91 and SMTP unreachable): both reported as Failed with a reason", !!t, await toasts());
  check("No Submitted or Delivered claimed", !/submitted|delivered\./i.test(t ?? ""), t);
  await sleep(6000);
  const hist = await tid("st-c-history").locator("li").evaluateAll((xs) => xs.map((x) => x.dataset.status));
  check("History lists both test messages as Failed", hist.filter((s) => s === "failed").length >= 2 && !hist.includes("submitted") && !hist.includes("delivered"), hist.join(","));
  check("Latest problem shown in plain words", /could not be reached|refused|network|mail server/i.test(await tid("st-c-error").innerText()), await tid("st-c-error").innerText().catch(() => ""));
  check("Main card: last message refused", /last message was refused/.test(await tid("st-n-status").innerText()), await tid("st-n-status").innerText());
  await page.screenshot({ path: `${out}/notify-real.png` });
  // restart: a new backend process loads the saved file with the app's own loader
  await stopBackend(be);
  be = await startBackend();
  await page.goto(`${base}/#/settings`, { waitUntil: "load" });
  await sleep(3000);
  if ((await tid("st-advanced-toggle").getAttribute("aria-expanded")) !== "true") await tid("st-advanced-toggle").click();
  await sleep(1300);
  check("After a restart: service still connected, details kept", !/needs to be connected/.test(await tid("st-n-status").innerText())
    && (await page.locator("#st-n-phone").inputValue()) === "+919812345678" && (await tid("st-n-method").locator("[aria-checked=true]").innerText()) === "SMS + Email");
  const after = await (await fetch(base + "/api/notifications/config")).json();
  check("After restart: auth key and password still never returned", after.msg91.authkey_set === true && after.smtp.password_set === true
    && !JSON.stringify(after).includes(AUTHKEY) && !JSON.stringify(after).includes(PASSWORD));
  check("No page errors or 5xx", errors.length === 0 && bad.length === 0, [...errors, ...bad].join(" | "));
} catch (e) {
  check("test run completed", false, String(e).slice(0, 300));
  await page.screenshot({ path: `${out}/crash.png` }).catch(() => {});
}
await b.close();
await stopBackend(be);
console.log(`notify-ui: PASS ${results.filter((r) => r.ok).length} / ${results.length}`);
