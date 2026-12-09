/**
 * The 10-second open time, measured on the wall clock, end to end: real backend (AccessEngine, VirtualDoor, relock task)
 * with the TEST DOUBLE face analyzer (backend/tests/ui_door_server.py) and Live Monitoring in Chromium (fake camera).
 * Not a real webcam. Reads the door from /api/door every 25 ms and the page's Access Status every 50 ms.
 *
 *   node scripts/door-timing-test.mjs <outDir> [port]
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [out = "screenshots/door-timing", port = "8794"] = process.argv.slice(2);
const base = `http://127.0.0.1:${port}`;
const BE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "backend");
const DATA = join(out, "data");
rmSync(DATA, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { "content-type": "application/json", origin: base };
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.error(`${ok ? "PASS" : "FAIL"} ${name}  ${detail}`); };
const server = spawn("python3", ["tests/ui_door_server.py", DATA, port], { cwd: BE, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, SHS_TEST_UNLOCK_SECONDS: "10" } });
const who = (w) => fetch(`${base}/__test__/who`, { method: "POST", headers: H, body: JSON.stringify({ who: w }) });
const door = async () => (await fetch(base + "/api/door")).json();
for (let i = 0; i < 80; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch { /* starting */ } await sleep(250); }

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-zygote", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["camera"] });
const page = await ctx.newPage();
await page.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
await sleep(3000);
const uiTitle = () => page.locator('[data-testid="door-title"]').first().innerText().catch(() => "");

async function run(label, { refreshAt = null, stayInView = false } = {}) {
  const api = [], ui = [];
  let stop = false;
  const pollApi = (async () => { let last = ""; while (!stop) { const d = await door().catch(() => null); const now = Date.now() / 1000;
    if (d && d.state !== last) { api.push({ t: now, state: d.state, since: d.since, until: d.unlocked_until }); last = d.state; } await sleep(25); } })();
  const pollUi = (async () => { let last = ""; while (!stop) { const t = await uiTitle(); if (t && t !== last) { ui.push({ t: Date.now() / 1000, title: t }); last = t; } await sleep(50); } })();
  await who("amrutha");
  if (!stayInView) { await sleep(2500); await who(null); }
  const t0 = Date.now();
  while (Date.now() - t0 < 16000) {
    if (refreshAt !== null && Date.now() - t0 > refreshAt * 1000) { refreshAt = null; await page.reload({ waitUntil: "load" }); }
    await sleep(100);
  }
  await who(null);
  stop = true; await pollApi; await pollUi;
  const open = api.find((x) => x.state === "UNLOCKED"), locked = api.find((x) => x.state === "LOCKED" && open && x.t > open.t);
  const lockedSince = locked ? (await door()).since : null; // the backend's own lock time
  const opened = open ? open.since : null;
  const uiOpen = ui.find((x) => /OPEN/.test(x.title)), uiClosing = ui.find((x) => /CLOSING/.test(x.title)), uiClosed = ui.filter((x) => x.title === "🔒 DOOR CLOSED").pop();
  const r = { label, backend_open_s: open && open.until - opened, backend_locked_after_s: lockedSince && opened ? +(lockedSince - opened).toFixed(3) : null,
    ui: ui.map((x) => ({ after_s: opened ? +(x.t - opened).toFixed(2) : null, title: x.title })),
    ui_closing_after_s: uiClosing && opened ? +(uiClosing.t - opened).toFixed(2) : null, ui_closed_after_s: uiClosed && opened ? +(uiClosed.t - opened).toFixed(2) : null };
  console.log(JSON.stringify(r));
  check(`${label}: backend relocks 10 s after opening (±0.15 s)`, r.backend_locked_after_s !== null && Math.abs(r.backend_locked_after_s - 10) <= 0.15, `locked after ${r.backend_locked_after_s} s`);
  check(`${label}: page shows OPEN, then CLOSING within 0.5 s of the deadline, then CLOSED`, !!uiOpen && r.ui_closing_after_s !== null && r.ui_closing_after_s <= 10.5 && r.ui_closed_after_s !== null && r.ui_closed_after_s > r.ui_closing_after_s,
    `closing ${r.ui_closing_after_s} s, closed ${r.ui_closed_after_s} s`);
  check(`${label}: page never shows the door open after the backend locked`, !ui.some((x) => /OPEN/.test(x.title) && !/OPENING/.test(x.title) && lockedSince && x.t > lockedSince + 0.05));
  await sleep(4000);
  return r;
}

const runs = [];
runs.push(await run("A person enters and leaves"));
runs.push(await run("B person stays in view the whole time (repeated recognition)", { stayInView: true }));
runs.push(await run("C page refreshed 5 s after opening", { refreshAt: 5 }));
// D: a deactivated member is DENIED: the door never opens
const before = (await door()).since;
await who("ravi"); await sleep(5000); await who(null);
const dd = await door();
check("D DENY never opens the door", dd.state === "LOCKED" && dd.since === before, JSON.stringify({ state: dd.state }));
await page.screenshot({ path: join(out, "after-timing.png") });
writeFileSync(join(out, "timing.json"), JSON.stringify({ runs, results }, null, 2));
await browser.close(); server.kill();
const fails = results.filter((x) => !x.ok).length;
console.error(`door-timing: PASS ${results.length - fails} / ${results.length}`);
process.exit(fails ? 1 : 0);
