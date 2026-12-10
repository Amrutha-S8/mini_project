/**
 * Settings > SMS backup against a real backend that uses the REAL TextBee code (no fakes; WhatsApp is off in this server).
 * Without a TextBee account (and, in the sandbox, without internet) every send must fail and say why:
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
const AUTHKEY = "tbk_real_code_test_421337AbCdEfGh";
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
  check("Not connected: one plain line, Send Test off", /^The SMS service needs to be connected\./.test(await tid("st-n-status").innerText()) && (await tid("st-n-test").isDisabled()),
    await tid("st-n-status").innerText());
  await page.locator("#st-n-name").fill("Asha");
  await page.locator("#st-n-phone").fill("9812345678");
  await tid("st-n-save").click();
  await sleep(1200);
  await tid("st-n-connect").click();
  await sleep(1500);
  check("Service form: SMS not connected", /SMS: Not connected/.test(await tid("st-c-state").innerText()), await tid("st-c-state").innerText());
  await tid("st-c-textbee_api_key").fill("x");
  await tid("st-c-save").click();
  check("A wrong API key is refused with the reason", !!(await until(async () => /Not saved: .*API key/i.test(await toasts()))), await toasts());
  await tid("st-c-textbee_api_key").fill(AUTHKEY);
  await tid("st-c-save").click();
  check("Saved: SMS ready (not yet tested)", !!(await until(async () => /SMS: Set up, not tested yet/.test(await tid("st-c-state").innerText()))),
    await tid("st-c-state").innerText().catch(() => ""));
  const envText = readFileSync(readFileSync(`${out}/backend.log`, "utf8").match(/env file: (\S+)/)[1], "utf8");
  check("Values written to the .env file", envText.includes(`TEXTBEE_API_KEY=${AUTHKEY}`) && !/MSG91/.test(envText));
  const cfg = await (await fetch(base + "/api/notifications/config")).text();
  check("The API key is never returned or shown", !cfg.includes(AUTHKEY) && !(await page.content()).includes(AUTHKEY) && !consoleText.join(" ").includes(AUTHKEY));
  await tid("st-c-check-textbee").click();
  check("Check TextBee without internet: a plain problem, nothing sent", !!(await until(async () => /Device: Problem: TextBee could not be reached/.test(await tid("st-c-textbee-check").innerText()), 40000)),
    await tid("st-c-textbee-check").innerText().catch(() => ""));
  await tid("st-n-test").click();
  const t = await until(async () => { const x = await toasts(); return /Test SMS failed/.test(x) ? x : null; }, 60000);
  check("Real Send Test Message (TextBee unreachable): reported as Failed with a reason", !!t, await toasts());
  check("No Submitted or Delivered claimed", !/submitted|delivered\./i.test(t ?? ""), t);
  await sleep(6000);
  const hist = await tid("st-c-history").locator("li").evaluateAll((xs) => xs.map((x) => x.dataset.status));
  check("History lists the test message as Failed", hist.includes("failed") && !hist.includes("submitted") && !hist.includes("delivered"), hist.join(","));
  check("Latest problem shown in plain words", /could not be reached|refused|network|TextBee/i.test(await tid("st-c-error").innerText()), await tid("st-c-error").innerText().catch(() => ""));
  check("Main card: last message refused", /last message was refused/.test(await tid("st-n-status").innerText()), await tid("st-n-status").innerText());
  await page.screenshot({ path: `${out}/notify-real.png` });
  await stopBackend(be);
  be = await startBackend();
  await page.goto(`${base}/#/settings`, { waitUntil: "load" });
  await sleep(3000);
  if ((await tid("st-advanced-toggle").getAttribute("aria-expanded")) !== "true") await tid("st-advanced-toggle").click();
  await sleep(1300);
  check("After a restart: service still set up, details kept", !/needs to be connected/.test(await tid("st-n-status").innerText())
    && (await page.locator("#st-n-phone").inputValue()) === "+919812345678");
  const after = await (await fetch(base + "/api/notifications/config")).json();
  check("After restart: API key still never returned", after.textbee.api_key_set === true && !JSON.stringify(after).includes(AUTHKEY));
  check("No page errors or 5xx", errors.length === 0 && bad.length === 0, [...errors, ...bad].join(" | "));
} catch (e) {
  check("test run completed", false, String(e).slice(0, 300));
  await page.screenshot({ path: `${out}/crash.png` }).catch(() => {});
}
await b.close();
await stopBackend(be);
console.log(`notify-ui: PASS ${results.filter((r) => r.ok).length} / ${results.length}`);
