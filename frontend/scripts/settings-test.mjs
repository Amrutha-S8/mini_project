/**
 * Settings (Page 6) browser test (headless Chromium, fake camera).
 *
 *   node scripts/settings-test.mjs <baseUrl> <outDir> [data|twilio|notoken|offline]
 *
 * data:    backend with SHS_ADMIN_TOKEN (= env SHS_TEST_TOKEN) and no Twilio values. Every shown value is compared
 *          with GET /api/settings; each change is made in the UI and checked in the backend, after a reload too.
 * twilio:  backend started with made-up Twilio values (env SHS_FAKE_SID / SHS_FAKE_AUTH / SHS_FAKE_PHONE):
 *          channels show as configured, and none of the values appears in the page. No message is sent.
 * notoken: backend without SHS_ADMIN_TOKEN: on this laptop every change still works; the page says the token is optional.
 * offline: frontend only: no page says "System Online", every card says the backend is offline.
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base = "http://127.0.0.1:8000", out = "screenshots", mode = "data"] = process.argv.slice(2);
const TOKEN = process.env.SHS_TEST_TOKEN ?? "";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, permissions: ["camera"] });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

const results = [];
const check = (name, ok, detail = "") => results.push({ test: `[${mode}] ${name}`, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
const apiGet = async (path) => (await page.request.get(base + path)).json();
const text = async (sel) => ((await page.locator(sel).first().textContent()) ?? "").trim();
const settle = (ms = 1000) => page.waitForTimeout(ms);
const sw = (name) => page.getByRole("switch", { name, exact: true });
const checked = async (name) => (await sw(name).getAttribute("aria-checked")) === "true";
const snap = (name) => page.screenshot({ path: `${out}/${name}.png` });
const toastText = async () => (await page.locator(".am-toast").allTextContents()).join(" | ");
const clearToasts = async () => {
  for (const b of await page.locator(".am-toast button[aria-label=Dismiss]").all()) await b.click().catch(() => {});
};
async function enterTokenIfAsked(token = TOKEN) {
  const tok = page.locator("#am-token");
  try {
    await tok.waitFor({ state: "visible", timeout: 2500 });
  } catch {
    return false;
  }
  await tok.fill(token);
  await page.getByRole("button", { name: "Continue" }).click();
  await settle(900);
  return true;
}
const openSettings = async () => {
  await page.locator("nav a", { hasText: "Settings" }).click();
  await settle(1800);
};

await page.goto(`${base}/#/settings`, { waitUntil: "load" });
await settle(3000);

if (mode === "offline") {
  await snap("settings-offline");
  check("Header says Backend Offline", (await text('[data-testid="backend-status"]')) === "Backend Offline");
  const chips = await page.locator(".st-card .am-chip-warn").count();
  check("Every settings card says the backend is offline", chips === 6, `${chips} of 6`);
  const sws = await page.getByRole("switch").evaluateAll((xs) => xs.map((x) => [x.disabled, x.getAttribute("aria-checked")]));
  check("No switch can be used or is shown as on", sws.length >= 6 && sws.every(([d, c]) => d && c === "false"), JSON.stringify(sws));
  check("No saved value is shown", (await page.locator(".st-select:not([data-testid=st-device-select]), [data-testid=st-system]").count()) === 0 && /Backend offline/.test(await text('[data-testid="st-basis"]')));
  check("Theme still works without the backend", await (async () => {
    await page.getByRole("radio", { name: "Light" }).click();
    await settle(400);
    const ok = (await page.evaluate(() => document.documentElement.dataset.theme)) === "light";
    await page.getByRole("radio", { name: "Dark" }).click();
    await settle(400);
    return ok;
  })());
  const pages = ["Dashboard", "Live Monitoring", "Access Management", "Security Events", "Analytics", "Settings"];
  const online = [];
  for (const p of pages) {
    await page.locator("nav a", { hasText: p }).first().click();
    await settle(p === "Dashboard" ? 2500 : 1500);
    if (/System Online/.test(await text("header"))) online.push(p);
    if (p === "Dashboard") await snap("dashboard-offline");
  }
  check("No page says System Online while the backend is offline", online.length === 0, online.join(","));
} else if (mode === "notoken") {
  await snap("settings-no-admin-token");
  const v = await apiGet("/api/settings");
  check("Backend reports no admin token", v.admin.admin_token_set === false);
  check("Page says the token is optional on this laptop", (await page.locator('[data-testid="st-locked"]').count()) === 0
    && /Optional/.test(await text('[data-testid="st-admin-token"]')) && /No token needed/.test(await text('[data-testid="st-local"]')));
  const sws = await page.getByRole("switch").evaluateAll((xs) => xs.map((x) => x.disabled));
  check("Every switch is usable on this laptop", sws.length === 6 && sws.every((x) => !x), JSON.stringify(sws));
  check("Saved values are still shown", await checked("Face Recognition access") === v.access.face_access_enabled && (await text('[data-testid="backend-status"]')).replace(" · recognition off", "") === "System Online");
} else if (mode === "twilio") {
  await snap("settings-twilio-configured");
  const v = await apiGet("/api/settings");
  check("Backend reports both channels configured", v.notifications.channels.whatsapp && v.notifications.channels.sms);
  check("Page shows both channels configured", /Configured/.test(await text('[data-testid="st-whatsapp"]')) && /Configured/.test(await text('[data-testid="st-sms"]')));
  const phone = process.env.SHS_FAKE_PHONE ?? "";
  check("Only the last 4 digits of the number are shown", (await text('[data-testid="st-recipient"]')).includes(`•••• ${phone.slice(-4)}`));
  const html = await page.content();
  const leaked = [process.env.SHS_FAKE_SID, process.env.SHS_FAKE_AUTH, phone, phone.slice(1), TOKEN].filter((x) => x && html.includes(x));
  check("No credential, token or full number in the page", leaked.length === 0, leaked.length ? "leaked" : "");
} else {
  // ---------------------------------------------------------------- shown values = saved values
  check("Settings is highlighted in the sidebar", (await text('nav a[aria-current="page"]')) === "Settings");
  check("Header says System Online with the backend running", (await text('[data-testid="backend-status"]')).replace(" · recognition off", "") === "System Online");
  await snap("01-settings");
  let v = await apiGet("/api/settings");
  const sel = async (id) => page.locator(`[data-testid="${id}"]`).inputValue();
  const shownMatches = async (v) => {
    const got = {
      face: await checked("Face Recognition access"), manual: await checked("Manual Override"), relock: await checked("Automatic Relock"),
      secs: v.access.auto_relock_enabled ? Number(await sel("st-relock-seconds")) : null, fps: Number(await sel("st-fps-select")),
      unknown: await checked("Notify: Unknown person"), hold: await checked("Notify: HOLD request"), ovr: await checked("Notify: Manual override"),
      level: await sel("st-alert-level-select"), cooldown: Number(await sel("st-cooldown-select")), door: await text('[data-testid="st-door-state"]'),
    };
    const exp = {
      face: v.access.face_access_enabled, manual: v.access.manual_override_enabled, relock: v.access.auto_relock_enabled,
      secs: v.access.auto_relock_enabled ? v.access.relock_seconds : null, fps: v.camera.frame_rate,
      unknown: v.alerts.notify_unknown_person, hold: v.alerts.notify_hold, ovr: v.alerts.notify_manual_override,
      level: v.alerts.security_alert_level, cooldown: v.alerts.cooldown_seconds, door: v.door.state,
    };
    return [JSON.stringify(got) === JSON.stringify(exp), `ui ${JSON.stringify(got)} api ${JSON.stringify(exp)}`];
  };
  check("Every control shows the saved backend value", ...(await shownMatches(v)));
  check("WhatsApp and SMS honestly shown as not configured, with the missing names",
    /Missing/.test(await text('[data-testid="st-whatsapp"]')) && /TWILIO_WHATSAPP_FROM/.test(await text('[data-testid="st-whatsapp"]'))
    && /Missing/.test(await text('[data-testid="st-sms"]')) && /TWILIO_AUTH_TOKEN/.test(await text('[data-testid="st-twilio"]')) && /Missing/.test(await text('[data-testid="st-recipient"]'))
    && !/Configured/.test(await text('section[aria-label="WhatsApp / SMS"]')));
  check("Admin token shown as set, never its value", /Set/.test(await text('[data-testid="st-admin-token"]')) && !(await page.content()).includes(TOKEN));
  const sys = await text('[data-testid="st-system"]');
  const sysSel = (k) => page.locator(`[data-testid="st-sys-${k}-select"]`).inputValue();
  check("System values (editable thresholds, HOLD timeout, retention; read-only cooldown) come from the backend",
    Number(await sysSel("recognized_at_similarity")) === v.system.recognized_at_similarity && Number(await sysSel("unknown_below_similarity")) === v.system.unknown_below_similarity
    && Number(await sysSel("hold_timeout_s")) === v.system.hold_timeout_s && Number(await sysSel("snapshot_retention_days")) === v.system.snapshot_retention_days
    && /Decision cooldown/.test(sys), sys);
  check("Camera card shows the real recognition engine state", (await text('[data-testid="st-vision"]')).includes(v.camera.vision.ready ? "Ready" : (v.camera.vision.reason ?? "").slice(0, 20)), await text('[data-testid="st-vision"]'));

  // ---------------------------------------------------------------- change on this laptop: no token prompt
  check("Admin & Security says this laptop needs no token", /No token needed/.test(await text('[data-testid="st-local"]'))
    && (await page.locator('[data-testid="st-tab-token"]').count()) === 0, await text('[data-testid="st-local"]'));
  await sw("Face Recognition access").click();
  const promptShown = await page.locator("#am-token").waitFor({ state: "visible", timeout: 2500 }).then(() => true, () => false);
  await settle(800);
  v = await apiGet("/api/settings");
  check("A change on this laptop saves without asking for the token", !promptShown && v.access.face_access_enabled === false && !(await checked("Face Recognition access")), `prompt=${promptShown}`);
  check("Success message names the change", /Saved: Face Recognition off/.test(await toastText()), await toastText());
  check("Face Recognition off explains the HOLD", /wait for your approval/.test(await text('[data-testid="st-face"]')));
  await clearToasts();
  await sw("Face Recognition access").click();
  await settle(900);

  // ---------------------------------------------------------------- access control
  await page.locator('[data-testid="st-relock-seconds"]').selectOption("30");
  await settle(900);
  await sw("Manual Override").click();
  await settle(900);
  v = await apiGet("/api/settings");
  check("Relock duration saved (and used by the door)", v.access.relock_seconds === 30 && (await apiGet("/api/door")).relock_seconds === 30);
  check("Manual Override off saved; Unlock now is gone", v.access.manual_override_enabled === false && (await page.getByRole("button", { name: "Unlock now…" }).count()) === 0);
  await sw("Manual Override").click();
  await settle(900);

  // manual override unlock: AccessEngine records it, then Lock now
  const decisionsBefore = (await apiGet("/api/access/decisions?limit=50")).items.length;
  await page.getByRole("button", { name: "Unlock now…" }).click();
  await page.locator("#am-note").fill("settings page browser test");
  await snap("03-manual-override-dialog");
  await page.locator("form button[type=submit]").click();
  await settle(1500);
  const dec = (await apiGet("/api/access/decisions?limit=50")).items;
  const door1 = await apiGet("/api/door");
  check("Manual override is recorded by AccessEngine as a MANUAL ALLOW", dec.length === decisionsBefore + 1 && dec[0].kind === "MANUAL" && dec[0].outcome === "ALLOW" && door1.state === "UNLOCKED",
    JSON.stringify(dec[0] ?? {}).slice(0, 160));
  await settle(1200);
  check("Door state and relock countdown shown", (await text('[data-testid="st-door-state"]')) === "UNLOCKED" && /Relocks in \d+ s/.test(await text('[data-testid="st-door"]')), await text('[data-testid="st-door"]'));
  await page.getByRole("button", { name: "Lock now", exact: true }).click();
  await settle(1200);
  check("Lock now locks the virtual door", (await apiGet("/api/door")).state === "LOCKED" && (await text('[data-testid="st-door-state"]')) === "LOCKED");
  await clearToasts();

  // ---------------------------------------------------------------- alert preferences
  await sw("Notify: HOLD request").click();
  await settle(800);
  await page.locator('[data-testid="st-alert-level-select"]').selectOption("medium");
  await settle(800);
  await page.locator('[data-testid="st-cooldown-select"]').selectOption("600");
  await settle(900);
  v = await apiGet("/api/settings");
  check("Alert preferences saved", v.alerts.notify_hold === false && v.alerts.security_alert_level === "medium" && v.alerts.cooldown_seconds === 600, JSON.stringify(v.alerts));
  check("A muted alert says it is still recorded", /still logged/.test(await text('[data-testid="st-notify_hold"]')));

  // ---------------------------------------------------------------- camera: frame rate used by Live Monitoring
  await page.locator('[data-testid="st-fps-select"]').selectOption("3");
  await settle(900);
  check("Frame rate saved", (await apiGet("/api/settings")).camera.frame_rate === 3);
  const devs = await page.locator('[data-testid="st-device-select"] option').allTextContents();
  check("Camera devices listed from this browser", devs.length >= 2 && devs[0] === "Default camera", devs.join(" | "));
  if (devs.length >= 2) {
    await page.locator('[data-testid="st-device-select"]').selectOption({ index: 1 });
    await settle(400);
  }
  const savedDevice = await page.evaluate(() => localStorage.getItem("shs-camera-device"));
  check("Camera choice saved in this browser", !!savedDevice);
  await snap("04-after-changes");

  // Live Monitoring in a second tab, so this tab can show the session while it streams
  const cam = await context.newPage();
  let sent = 0;
  cam.on("websocket", (ws) => {
    if (ws.url().includes("/ws/camera")) ws.on("framesent", (f) => typeof f.payload !== "string" && sent++);
  });
  await cam.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
  await cam.waitForTimeout(5000);
  sent = 0;
  await cam.waitForTimeout(5000);
  const rate = sent / 5;
  check("Live Monitoring sends frames at the saved 3 fps", rate > 1.5 && rate <= 3.6, `${rate.toFixed(1)} frames/s`);
  await settle(5500); // Settings refreshes every 5 s
  const liveText = await text('[data-testid="st-camera-live"]');
  check("Camera card shows the live camera session from the backend", /Connected: .*frames/.test(liveText) && /Streaming/.test(liveText), liveText);
  await snap("05-camera-streaming");
  await cam.close();
  await settle(6000);
  check("Camera card shows Idle after the camera stops", /Idle/.test(await text('[data-testid="st-camera-live"]')), await text('[data-testid="st-camera-live"]'));

  // ---------------------------------------------------------------- WhatsApp / SMS test: honest result
  await clearToasts();
  await page.getByRole("button", { name: "Test SMS" }).click();
  await settle(1500);
  check("Test message reports 'not configured' (not a fake success)", /SMS test not sent: not configured \(missing TWILIO_ACCOUNT_SID/.test(await toastText()), await toastText());
  check("Last delivery shows the recorded result", /not configured/.test(await text('[data-testid="st-last-delivery"]')), await text('[data-testid="st-last-delivery"]'));
  await snap("06-test-message");

  // ---------------------------------------------------------------- no token buttons on this laptop
  check("No Enter token / Forget buttons on this laptop", (await page.getByRole("button", { name: /Enter token|Forget|Verify/ }).count()) === 0);

  // ---------------------------------------------------------------- theme
  await page.getByRole("radio", { name: "Light" }).click();
  await settle(800);
  check("Theme switch applies and is saved in this browser",
    (await page.evaluate(() => document.documentElement.dataset.theme)) === "light" && (await page.evaluate(() => localStorage.getItem("shs-theme"))) === "light");
  await snap("07-light-theme");
  await page.getByRole("radio", { name: "Dark" }).click();
  await settle(600);

  // ---------------------------------------------------------------- reload: values come back from the backend
  await page.reload({ waitUntil: "load" });
  await settle(3000);
  v = await apiGet("/api/settings");
  check("After a reload every control shows the saved backend value", ...(await shownMatches(v)));
  check("Saved values survived (relock 30 s, HOLD alerts off, 3 fps)", v.access.relock_seconds === 30 && v.alerts.notify_hold === false && v.camera.frame_rate === 3);
  const evs = (await apiGet("/api/events?type=settings&limit=50")).items.map((e) => e.data?.key);
  check("Every change is logged as a settings event", ["face_access_enabled", "relock_seconds", "manual_override_enabled", "alert.notify_hold", "alert.security_alert_level", "alert.cooldown_seconds", "camera.frame_rate"].every((k) => evs.includes(k)), evs.join(","));
  check("No admin token or credential in the page", !(await page.content()).includes(TOKEN));
  await snap("08-settings-final");

  // other pages: header shows the real state
  const online = [];
  for (const p of ["Dashboard", "Live Monitoring", "Access Management", "Security Events", "Analytics"]) {
    await page.locator("nav a", { hasText: p }).first().click();
    await settle(p === "Dashboard" ? 2500 : 1500);
    if ((await text('[data-testid="backend-status"]')).replace(" · recognition off", "") === "System Online") online.push(p);
  }
  check("Pages 1–5 show System Online while the backend runs", online.length === 5, online.join(","));
}

check("No page errors", errors.filter((e) => !/Failed to load resource|ERR_CONNECTION_REFUSED|WebSocket connection/.test(e)).length === 0, errors.join(" | "));
console.log(JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
await browser.close();
