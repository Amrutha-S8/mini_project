/**
 * Settings (Page 6) browser test (headless Chromium, fake camera, 1366x768 laptop window).
 *
 *   node scripts/settings-test.mjs <baseUrl> <outDir> [data|msg91|notoken|offline]
 *
 * data:    backend with SHS_ADMIN_TOKEN (= env SHS_TEST_TOKEN) and no MSG91 / SMTP values. Every shown value is compared
 *          with GET /api/settings; each change is made in the UI and checked in the backend, after a reload too.
 * msg91:   .vt/notify_ui_server.py in "fake" mode (env SHS_TEST_DIR = its directory): the service is connected from
 *          Advanced Settings, test messages go to the local MSG91 / mail fakes (outbox.jsonl), a delivery report is
 *          posted to the webhook, and a refused send shows as Failed. The auth key and password never reach the page.
 * notoken: backend without SHS_ADMIN_TOKEN: on this laptop every change still works.
 * offline: frontend only: no page says "System Online", every card says the backend is offline.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base = "http://127.0.0.1:8000", out = "screenshots", mode = "data"] = process.argv.slice(2);
const TOKEN = process.env.SHS_TEST_TOKEN ?? "";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["camera"] });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

const results = [];
const check = (name, ok, detail = "") => results.push({ test: `[${mode}] ${name}`, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
const hdr = TOKEN ? { "X-Admin-Token": TOKEN } : {};
const apiGet = async (path) => (await page.request.get(base + path, { headers: hdr })).json();
const tid = (id) => page.locator(`[data-testid="${id}"]`);
const text = async (sel) => ((await page.locator(sel).first().textContent()) ?? "").trim();
const ttext = (id) => text(`[data-testid="${id}"]`);
const settle = (ms = 1000) => page.waitForTimeout(ms);
const sw = (name) => page.getByRole("switch", { name, exact: true });
const checked = async (name) => (await sw(name).getAttribute("aria-checked")) === "true";
const snap = (name) => page.screenshot({ path: `${out}/${name}.png` });
const toastText = async () => (await page.locator(".am-toast").allTextContents()).join(" | ");
const clearToasts = async () => {
  for (const b of await page.locator(".am-toast button[aria-label=Dismiss]").all()) await b.click().catch(() => {});
};
const methodShown = async () => (await tid("st-n-method").locator("[aria-checked=true]").textContent())?.trim();
const cardsText = async () => (await page.locator(".st3-status, .st3-card, .st2-card").allTextContents()).join(" ");
const closeAdvanced = async () => {
  if ((await tid("st-advanced-toggle").getAttribute("aria-expanded")) === "true") await tid("st-advanced-toggle").click();
  await settle(900);
};
const openAdvanced = async () => {
  if ((await tid("st-advanced-toggle").getAttribute("aria-expanded")) !== "true") await tid("st-advanced-toggle").click();
  await settle(1200);
};
/** main-page cards (Face Recognition, Notifications, Auto Lock) stage a change; Save Changes sends it to the backend */
const saveChanges = async () => {
  await tid("st-save").click();
  await settle(1300);
};
const unsaved = async () => Number(((await ttext("st-unsaved")).match(/^(\d+) unsaved/) ?? [0, 0])[1]);
const withCamera = async (fn) => {
  await tid("st-camera-open").click();
  await tid("st-camera-dialog").waitFor({ timeout: 3000 }).catch(() => {});
  await settle(400);
  try { return await fn(); } finally { await page.keyboard.press("Escape"); await settle(400); }
};
/** layout at the current window: no card scrolls inside, nothing is cut off, the page needs no scrollbar */
const layout = () => page.evaluate(() => {
  const bad = [];
  for (const el of document.querySelectorAll(".st-grid .glass-card, .st-grid .glass-card *")) {
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) bad.push(`inner scroll ${String(el.className).slice(0, 30)}`);
  }
  for (const c of document.querySelectorAll(".st2-card, .st3-card, .st3-status")) {
    const r = c.getBoundingClientRect();
    for (const k of c.querySelectorAll("button, input, select")) {
      const q = k.getBoundingClientRect();
      if (q.width && (q.bottom > r.bottom + 1 || q.right > r.right + 1)) bad.push(`cut off: ${c.getAttribute("aria-label")}`);
    }
  }
  const g = document.querySelector(".st-grid");
  return { bad: [...new Set(bad)], over: g.scrollHeight - g.clientHeight };
});

await page.goto(`${base}/#/settings`, { waitUntil: "load" });
await settle(3000);

if (mode === "offline") {
  await snap("settings-offline");
  check("Header says Backend Offline", (await ttext("backend-status")) === "Backend Offline");
  check("Status banner says the backend is offline, not Active", /Backend offline/.test(await ttext("st-overall")) && !/Active/.test(await ttext("st-chip-recognition")), await ttext("st-overall"));
  const mainOff = await page.locator(".st3-card").allTextContents();
  check("Every main card says the backend is offline", mainOff.length === 4 && mainOff.filter((t) => /Backend offline/.test(t)).length === 3 && (await tid("st-save").isDisabled()) && (await tid("st-reset").isDisabled()), mainOff.join(" | "));
  await openAdvanced();
  const chips = await page.locator(".st2-card .am-chip-warn").count();
  check("Every More settings section says the backend is offline", chips === 4 && /Backend offline/.test(await ttext("st-system")), `${chips} chips`);
  const sws = await page.getByRole("switch").evaluateAll((xs) => xs.map((x) => [x.disabled, x.getAttribute("aria-checked")]));
  check("No switch can be used or is shown as on", sws.length >= 4 && sws.every(([d, c]) => d && c === "false"), JSON.stringify(sws));
  check("No saved value is shown; plain offline message", (await tid("st-relock-seconds").count()) === 0 && /Backend offline/.test(await ttext("st-basis"))
    && (await tid("st-n-save").isDisabled()) && (await tid("st-n-test").isDisabled()));
  check("Theme still works without the backend", await (async () => {
    await tid("st-theme").getByRole("radio", { name: "Light" }).click();
    await settle(400);
    const ok = (await page.evaluate(() => document.documentElement.dataset.theme)) === "light";
    await tid("st-theme").getByRole("radio", { name: "Dark" }).click();
    await settle(400);
    return ok;
  })());
  const online = [];
  for (const p of ["Dashboard", "Live Monitoring", "Access Management", "Security Events", "Analytics", "Settings"]) {
    await page.locator("nav a", { hasText: p }).first().click();
    await settle(p === "Dashboard" ? 2500 : 1500);
    if (/System Online/.test(await text("header"))) online.push(p);
  }
  check("No page says System Online while the backend is offline", online.length === 0, online.join(","));
} else if (mode === "notoken") {
  await snap("settings-no-admin-token");
  const v = await apiGet("/api/settings");
  check("Backend reports no admin token", v.admin.admin_token_set === false);
  await openAdvanced();
  check("Admin Access says this laptop has full access", /Full access/.test(await ttext("st-local")), await ttext("st-local"));
  const sws = await Promise.all(["Face Recognition access", "Security Alerts", "Automatic Relock", "Manual Override"].map((n) => sw(n).isDisabled()));
  check("Every switch is usable on this laptop", sws.every((x) => !x), JSON.stringify(sws));
  await sw("Automatic Relock").click();
  await saveChanges();
  check("A change saves without any token", (await apiGet("/api/settings")).access.auto_relock_enabled === false && (await page.locator("#am-token").count()) === 0);
  await sw("Automatic Relock").click();
  await saveChanges();
} else if (mode === "msg91") {
  const dir = process.env.SHS_TEST_DIR;
  const outbox = () => (existsSync(`${dir}/outbox.jsonl`) ? readFileSync(`${dir}/outbox.jsonl`, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
  // safety: only ever type credentials into the fake test server (its settings file is SHS_TEST_DIR/test.env and it has
  // a public base URL); never into a real backend that happens to listen on the port
  const probe = await (await page.request.get(base + "/api/notifications/config", { headers: hdr })).json().catch(() => ({}));
  if (!dir || !existsSync(dir) || !probe?.webhook?.public_base_url_set) {
    console.log(JSON.stringify({ results: [{ test: "[msg91] connected to the fake test server", result: "FAIL", detail: "refusing to save test credentials" }] }));
    await browser.close();
    process.exit(1);
  }
  const AUTHKEY = `fakeauthkey${Math.random().toString(36).slice(2, 14)}`;
  const PASSWORD = `app-pass-${Math.random().toString(36).slice(2, 12)}`;
  check("Notifications card: service not connected, Configure link", /Service not connected/.test(await ttext("st-n-summary")) && (await tid("st-notify-configure").count()) === 1, await ttext("st-n-summary"));
  await tid("st-notify-configure").click();
  await settle(1300);
  check("Configure opens More settings at the notification details", (await tid("st-advanced-toggle").getAttribute("aria-expanded")) === "true" && (await page.locator("#st-notify-details").isVisible()));
  check("Before connecting: one plain line and a Connect Service link",
    /Notification service needs to be connected\./.test(await ttext("st-n-status")) && (await tid("st-n-connect").count()) === 1 && (await tid("st-n-test").isDisabled()));
  // your details: SMS + Email
  await page.locator("#st-n-name").fill("Asha Rao");
  await page.locator("#st-n-phone").fill("+91 98123 45678");
  await page.locator("#st-n-email").fill("asha@example.com");
  await tid("st-n-method").getByRole("radio", { name: "SMS + Email" }).click();
  await tid("st-n-save").click();
  await settle(1200);
  let prof = await apiGet("/api/profile");
  check("Save & Connect stores name, phone (E.164) and email in the profile, and the method", prof.name === "Asha Rao" && prof.phone === "+919812345678"
    && prof.email === "asha@example.com" && (await apiGet("/api/settings")).alerts.method === "both", JSON.stringify(prof));
  // Connect Service -> Advanced Settings, administrator form
  await tid("st-n-connect").click();
  await settle(1500);
  check("Connect Service opens Advanced Settings at the service form", (await tid("st-advanced-toggle").getAttribute("aria-expanded")) === "true" && (await tid("st-connect").isVisible()));
  await tid("st-c-msg91_authkey").fill(AUTHKEY);
  await tid("st-c-msg91_template_id").fill("64f0c0ffee1234567890abcd");
  await tid("st-c-smtp_host").fill("smtp.example.com");
  await tid("st-c-smtp_user").fill("alerts@example.com");
  await tid("st-c-smtp_password").fill(PASSWORD);
  await tid("st-c-smtp_from").fill("alerts@example.com");
  await snap("m1-connect-form");
  await tid("st-c-save").click();
  await settle(1500);
  const env = readFileSync(`${dir}/test.env`, "utf8");
  check("Service values saved to the .env file (with a webhook token)", env.includes(`MSG91_AUTHKEY=${AUTHKEY}`) && env.includes(`SMTP_PASSWORD=${PASSWORD}`)
    && /MSG91_TEMPLATE_ID=64f0c0ffee1234567890abcd/.test(env) && /MSG91_WEBHOOK_TOKEN=\S{20,}/.test(env));
  check("Auth key and password are not in the page after saving", !(await page.content()).includes(AUTHKEY) && !(await page.content()).includes(PASSWORD)
    && (await tid("st-c-msg91_authkey").inputValue()) === "");
  check("Advanced shows both services saved", /SMS \(MSG91\): Saved, not tested yet · Email: Saved, not tested yet/.test(await ttext("st-c-state")), await ttext("st-c-state"));
  const hook = await ttext("st-c-webhook");
  const url = (hook.match(/https:\/\/\S+/) ?? [""])[0];
  check("Delivery webhook URL shown for the MSG91 panel", /\/api\/notifications\/msg91-dlr\/\S{20,}/.test(url), hook);
  check("Details card: connected, Connect Service gone", /Connected\. Send a test message/.test(await ttext("st-n-status")) && (await tid("st-n-connect").count()) === 0, await ttext("st-n-status"));
  check("Notifications card: SMS + Email connected", /SMS \+ Email · connected/.test(await ttext("st-n-summary")), await ttext("st-n-summary"));
  await tid("st-c-check-email").click();
  await settle(900);
  check("Check email server logs in without sending", /Email server OK/.test(await ttext("st-c-check")) && outbox().length === 0, await ttext("st-c-check"));
  // test both
  await clearToasts();
  await tid("st-n-test").click();
  await settle(2500);
  const box = outbox();
  const sms = box.find((x) => x.kind === "sms");
  const mail = box.find((x) => x.kind === "email");
  check("Send Test Message (SMS + Email) sends one SMS through MSG91 Flow and one email", box.length === 2 && sms?.url === "https://control.msg91.com/api/v5/flow"
    && sms.body.template_id === "64f0c0ffee1234567890abcd" && sms.body.recipients?.[0]?.mobiles === "919812345678" && sms.authkey_sent && mail?.to === "asha@example.com",
    JSON.stringify(box).slice(0, 300));
  const t = await toastText();
  check("Both results shown as Submitted, not Delivered", /Test SMS submitted to MSG91/.test(t) && /Test Email submitted to the mail server/.test(t) && !/delivered\./i.test(t), t);
  await settle(1500);
  let hist = await tid("st-c-history").locator("li").evaluateAll((xs) => xs.map((x) => x.dataset.status));
  check("History: SMS and Email Submitted", hist.filter((s) => s === "submitted").length >= 2, hist.join(","));
  // delivery report from MSG91 (form field "data")
  // MSG91 posts the request id it returned when the SMS was submitted; the page only shows its tail, so read it from the database
  const smsJob = (await apiGet("/api/notifications/history")).items.find((x) => x.channel === "sms");
  const { execFileSync } = await import("node:child_process");
  const requestId = execFileSync("python3", ["-c", "import sqlite3,sys; print(sqlite3.connect(sys.argv[1]).execute('SELECT sid FROM notification_jobs WHERE id=?', (int(sys.argv[2]),)).fetchone()[0])",
    `${dir}/shs.db`, String(smsJob.id)]).toString().trim();
  const path = url.replace(/^https:\/\/[^/]+/, "");
  const r1 = await page.request.post(base + path, { form: { data: JSON.stringify([{ requestId, report: [{ status: "1", desc: "DELIVERED", number: "919812345678" }] }]) } });
  const r2 = await page.request.post(`${base}/api/notifications/msg91-dlr/wrong-token-123456789`, { form: { data: "[]" } });
  await settle(6000); // settings refresh
  hist = await tid("st-c-history").locator("li").evaluateAll((xs) => xs.map((x) => x.dataset.status));
  check("MSG91 delivery report marks the SMS Delivered; a wrong webhook token is refused", r1.ok() && r2.status() === 404 && hist.includes("delivered"), `${r1.status()} ${r2.status()} ${hist}`);
  check("Email stays Submitted (mail servers report no delivery)", (await apiGet("/api/notifications/history")).items.find((x) => x.channel === "email")?.status === "submitted");
  check("Main card shows the latest delivery", /Delivered \(SMS\)|Submitted \(Email\)/.test(await ttext("st-last-delivery")), await ttext("st-last-delivery"));
  await snap("m2-delivered");
  // MSG91 refuses
  writeFileSync(`${dir}/fail_sms`, "1");
  await clearToasts();
  await tid("st-n-method").getByRole("radio", { name: "SMS", exact: true }).click();
  await tid("st-n-save").click();
  await settle(1000);
  await tid("st-n-test").click();
  await settle(2500);
  check("A refused SMS shows Failed with MSG91's reason", /Test SMS failed: .*(auth key|Authentication)/i.test(await toastText()), await toastText());
  await settle(5500);
  hist = await tid("st-c-history").locator("li").evaluateAll((xs) => xs.map((x) => x.dataset.status));
  check("History shows Failed", hist[0] === "failed", hist.join(","));
  check("Details card: the last message was refused", /last message was refused/.test(await ttext("st-n-status")), await ttext("st-n-status"));
  check("Notifications card: last message refused", /last message refused/.test(await ttext("st-n-summary")), await ttext("st-n-summary"));
  rmSync(`${dir}/fail_sms`);
  await snap("m3-failed");
  // ---- WhatsApp (Meta Cloud API, local fake): connect, test, also by WhatsApp next to SMS
  const WATOKEN = `EAAGfake${Math.random().toString(36).slice(2, 14)}${Math.random().toString(36).slice(2, 14)}`;
  check("WhatsApp part of the service form, not connected yet", /WhatsApp: Not connected/.test(await ttext("st-c-state")) && (await tid("st-c-test-whatsapp").isDisabled()), await ttext("st-c-state"));
  await tid("st-c-whatsapp_token").fill(WATOKEN);
  await tid("st-c-whatsapp_phone_number_id").fill("106540352242922");
  await tid("st-c-save").click();
  await settle(1500);
  check("WhatsApp saved to the .env file, token never in the page", readFileSync(`${dir}/test.env`, "utf8").includes(`WHATSAPP_TOKEN=${WATOKEN}`)
    && /WhatsApp: Saved, not tested yet/.test(await ttext("st-c-state")) && !(await page.content()).includes(WATOKEN), await ttext("st-c-state"));
  const before = outbox().length;
  await tid("st-c-test-whatsapp").click();
  await settle(2000);
  const wmsg = outbox().slice(before).find((x) => x.kind === "whatsapp");
  check("Send WhatsApp test: one Cloud API template message to the homeowner, shown as accepted (not delivered)",
    wmsg?.url === "https://graph.facebook.com/v26.0/106540352242922/messages" && wmsg.body.to === "919812345678" && wmsg.body.template?.name === "hello_world" && wmsg.bearer_sent
    && /accepted by Meta/.test(await ttext("st-c-wa-test")) && !/delivered\b(?! not)/i.test((await ttext("st-c-wa-test")).replace("delivery not confirmed", "")), JSON.stringify(wmsg).slice(0, 200));
  writeFileSync(`${dir}/fail_whatsapp`, "1");
  await tid("st-c-test-whatsapp").click();
  await settle(2000);
  check("A WhatsApp refusal says what to do", /recipient list/.test(await ttext("st-c-wa-test")), await ttext("st-c-wa-test"));
  rmSync(`${dir}/fail_whatsapp`);
  await sw("Also send by WhatsApp").click();
  await tid("st-n-save").click();
  await settle(1500);
  check("Also send by WhatsApp is saved, and the Notifications card says so", (await apiGet("/api/settings")).alerts.whatsapp === true
    && /SMS \+ WhatsApp/.test(await ttext("st-n-summary")), await ttext("st-n-summary"));
  await snap("m4-whatsapp");
  const html = await page.content();
  check("No MSG91 auth key, SMTP password, WhatsApp token or admin token in the page", ![AUTHKEY, PASSWORD, TOKEN, WATOKEN].some((x) => x && html.includes(x)));
  // reload: details and method come back
  await page.reload({ waitUntil: "load" });
  await settle(3000);
  await openAdvanced();
  check("After a reload: saved name, phone, email and method", (await page.locator("#st-n-name").inputValue()) === "Asha Rao" && (await page.locator("#st-n-phone").inputValue()) === "+919812345678"
    && (await page.locator("#st-n-email").inputValue()) === "asha@example.com" && (await methodShown()) === "SMS");
} else {
  // ---------------------------------------------------------------- layout
  check("Settings is highlighted in the sidebar", (await text('nav a[aria-current="page"]')) === "Settings");
  check("Header says System Online with the backend running", (await ttext("backend-status")).replace(" · recognition off", "") === "System Online");
  await snap("01-settings");
  const titles = await page.locator(".st3-card h2").allTextContents();
  check("Status banner, then four cards in order", (await page.locator(".st3-status").count()) === 1
    && JSON.stringify(titles) === JSON.stringify(["Face Recognition", "Camera Settings", "Notifications", "Auto Lock"]), titles.join(","));
  check("Reset Defaults and Save Changes at the bottom, nothing unsaved", (await tid("st-reset").isEnabled()) && (await tid("st-save").isDisabled()) && (await unsaved()) === 0);
  check("More settings collapsed by default", (await tid("st-advanced-toggle").getAttribute("aria-expanded")) === "false" && (await tid("st-advanced").count()) === 0);
  const h0 = await apiGet("/api/health");
  const v0 = await apiGet("/api/settings");
  const ready0 = !!h0.recognition?.ready && !!v0.camera.vision.ready;
  check("Status banner: Active only when the face models are loaded", ready0
    ? /Active|Test double/.test(await ttext("st-chip-recognition"))
    : /Not running/.test(await ttext("st-chip-recognition")) && /Face recognition is not running/.test(await ttext("st-overall")) && !/Active/.test(await ttext("st-overall")),
    `ready=${ready0} chip=${await ttext("st-chip-recognition")} banner=${await ttext("st-overall")}`);
  check("Face Recognition card shows the real engine status", ready0 ? /Engine running/.test(await ttext("st-face-engine")) : /Engine not running/.test(await ttext("st-face-engine")), await ttext("st-face-engine"));
  let lay = await layout();
  check("1366x768: everything fits, no inner scrollbars, nothing cut off", lay.bad.length === 0 && lay.over <= 0, JSON.stringify(lay));
  const main = await cardsText();
  check("No env variable names or Twilio on the main page", !/[A-Z0-9]+_[A-Z0-9_]+/.test(main) && !/twilio/i.test(await page.locator("main").textContent()), main.match(/[A-Z0-9]+_[A-Z0-9_]+|twilio/i)?.[0]);

  // ---------------------------------------------------------------- shown values = saved values
  let v = await apiGet("/api/settings");
  const shownMatches = async (v) => {
    await openAdvanced();
    const got = {
      face: await checked("Face Recognition access"), manual: await checked("Manual Override"), relock: await checked("Automatic Relock"),
      secs: v.access.auto_relock_enabled ? Number(await tid("st-relock-seconds").inputValue()) : null,
      alerts: await checked("Security Alerts"), unknown: await checked("Alert: Unknown Face Detected"), denied: await checked("Alert: Entry Denied"),
      repeated: await checked("Alert: Repeated Failed Attempts"), camera: await checked("Alert: Camera Disconnected"), system: await checked("Alert: System Warnings"),
      method: await methodShown(),
    };
    const exp = {
      face: v.access.face_access_enabled, manual: v.access.manual_override_enabled, relock: v.access.auto_relock_enabled,
      secs: v.access.auto_relock_enabled ? v.access.relock_seconds : null,
      alerts: v.alerts.alerts_enabled, unknown: v.alerts.notify_unknown_person, denied: v.alerts.notify_access_denied,
      repeated: v.alerts.notify_repeated_failures, camera: v.alerts.notify_tampering, system: v.alerts.notify_system,
      method: { sms: "SMS", email: "Email", both: "SMS + Email" }[v.alerts.method],
    };
    return [JSON.stringify(got) === JSON.stringify(exp), `ui ${JSON.stringify(got)} api ${JSON.stringify(exp)}`];
  };
  check("Every control shows the saved backend value", ...(await shownMatches(v)));
  lay = await layout();
  check("More settings open: no inner scrollbars, nothing cut off", lay.bad.length === 0, JSON.stringify(lay));
  await snap("02-more-settings");
  check("Relock choices are 5 / 10 / 30 sec / 1 min", (await tid("st-relock-seconds").locator("option").allTextContents()).join(",").startsWith("5 sec,10 sec,30 sec,1 min"));
  check("Notifications: missing service shown as one plain line with Connect Service",
    (await ttext("st-n-status")).startsWith("Notification service needs to be connected.") && (await tid("st-n-connect").count()) === 1 && (await tid("st-n-test").isDisabled()), await ttext("st-n-status"));
  check("Phone field starts with +91", (await page.locator("#st-n-phone").inputValue()).startsWith("+91"));

  // ---------------------------------------------------------------- change on this laptop: no token prompt
  check("Admin Access: this laptop has full access", /Full access/.test(await ttext("st-local")));
  await sw("Face Recognition access").click();
  await settle(500);
  check("A main-card switch is staged: shown as unsaved, backend unchanged", (await unsaved()) === 1 && (await tid("st-save").isEnabled())
    && (await apiGet("/api/settings")).access.face_access_enabled === true && !(await checked("Face Recognition access")), await ttext("st-unsaved"));
  await sw("Face Recognition access").click();
  await settle(300);
  check("Switching back clears the unsaved change", (await unsaved()) === 0 && (await tid("st-save").isDisabled()));
  await sw("Face Recognition access").click();
  await tid("st-save").click();
  const promptShown = await page.locator("#am-token").waitFor({ state: "visible", timeout: 2500 }).then(() => true, () => false);
  await settle(800);
  v = await apiGet("/api/settings");
  check("Save Changes on this laptop saves without asking for the token", !promptShown && v.access.face_access_enabled === false && !(await checked("Face Recognition access")) && (await unsaved()) === 0, `prompt=${promptShown}`);
  check("Success message names the change", /Saved: Face Recognition off/.test(await toastText()), await toastText());
  check("Face Recognition off explains the HOLD", /wait for your approval/.test(await ttext("st-face")));
  await clearToasts();
  await sw("Face Recognition access").click();
  await saveChanges();

  // ---------------------------------------------------------------- access control
  await tid("st-relock-seconds").selectOption("30");
  await saveChanges();
  await sw("Manual Override").click();
  await settle(900);
  v = await apiGet("/api/settings");
  check("Relock duration saved and used by the door", v.access.relock_seconds === 30 && (await apiGet("/api/door")).relock_seconds === 30);
  check("Manual Override off saved", v.access.manual_override_enabled === false && /nobody can open/.test(await ttext("st-override")));
  await sw("Manual Override").click();
  await settle(900);
  await sw("Automatic Relock").click();
  await saveChanges();
  check("Automatic Relock off: duration locked and a warning", (await apiGet("/api/settings")).access.auto_relock_enabled === false && (await tid("st-relock-seconds").isDisabled())
    && /stays open/.test(await ttext("st-relock")));
  await sw("Automatic Relock").click();
  await saveChanges();

  // ---------------------------------------------------------------- Reset Defaults (staged) + Save Changes
  await sw("Face Recognition access").click();
  await saveChanges();
  await clearToasts();
  await tid("st-reset").click();
  await settle(500);
  v = await apiGet("/api/settings");
  check("Reset Defaults stages the defaults without saving", (await unsaved()) === 2 && (await checked("Face Recognition access")) && (await tid("st-relock-seconds").inputValue()) === "5"
    && v.access.face_access_enabled === false && v.access.relock_seconds === 30, `${await ttext("st-unsaved")} ${JSON.stringify(v.access)}`);
  await page.reload({ waitUntil: "load" });
  await settle(3000);
  check("A reload drops unsaved changes and shows the saved values", (await unsaved()) === 0 && !(await checked("Face Recognition access")) && (await tid("st-relock-seconds").inputValue()) === "30");
  await tid("st-reset").click();
  await saveChanges();
  v = await apiGet("/api/settings");
  check("Reset Defaults + Save Changes saves the defaults", v.access.face_access_enabled === true && v.access.auto_relock_enabled === true && v.access.relock_seconds === 5 && v.alerts.alerts_enabled === true
    && /Saved: .*Face Recognition on.*relock after 5 sec/.test(await toastText()), `${JSON.stringify(v.access)} ${await toastText()}`);
  await tid("st-relock-seconds").selectOption("30");
  await saveChanges();
  await clearToasts();
  await openAdvanced();

  // manual override: AccessEngine records it and unlocks; Lock now locks
  const before = (await apiGet("/api/access/decisions?limit=50")).items.length;
  await page.getByRole("button", { name: "Unlock now…" }).click();
  await page.locator("#am-note").fill("settings page browser test");
  await page.getByRole("button", { name: "Unlock Door" }).click();
  await settle(1500);
  const dec = (await apiGet("/api/access/decisions?limit=50")).items;
  check("Unlock now: AccessEngine records a MANUAL ALLOW, then the door unlocks", dec.length === before + 1 && dec[0].kind === "MANUAL" && dec[0].outcome === "ALLOW"
    && (await apiGet("/api/door")).state === "UNLOCKED" && (await ttext("st-door-state")) === "UNLOCKED" && /\d+ s/.test(await ttext("st-door-relock")));
  await closeAdvanced();
  lay = await layout();
  check("Door unlocked: the page still fits", lay.bad.length === 0 && lay.over <= 0, JSON.stringify(lay));
  await snap("02b-door-unlocked");
  await openAdvanced();
  await page.getByRole("button", { name: "Lock now", exact: true }).click();
  await settle(1200);
  check("Lock now locks the virtual door", (await apiGet("/api/door")).state === "LOCKED" && (await ttext("st-door-state")) === "LOCKED");
  await clearToasts();

  // ---------------------------------------------------------------- alert preferences
  await sw("Alert: Entry Denied").click();
  await settle(800);
  check("Entry Denied alerts off saved", (await apiGet("/api/settings")).alerts.notify_access_denied === false);
  await sw("Security Alerts").click();
  await saveChanges();
  v = await apiGet("/api/settings");
  check("Security Alerts off: saved, types locked, events still recorded", v.alerts.alerts_enabled === false && (await sw("Alert: Unknown Face Detected").isDisabled())
    && /still recorded/.test(await ttext("st-alerts-main")));
  await sw("Security Alerts").click();
  await saveChanges();
  await sw("Alert: Entry Denied").click();
  await settle(800);

  // ---------------------------------------------------------------- notifications: validation and saving
  await page.locator("#st-n-phone").fill("98123");
  await settle(200);
  check("A wrong phone number is explained and cannot be saved", /country code/.test(await ttext("st-notify-form")) && (await tid("st-n-save").isDisabled()));
  await page.locator("#st-n-phone").fill("98123 45678");
  await page.locator("#st-n-email").fill("not-an-email");
  await settle(200);
  check("A wrong email is explained and cannot be saved", /valid email/.test(await ttext("st-notify-form")) && (await tid("st-n-save").isDisabled()));
  await page.locator("#st-n-email").fill("");
  await tid("st-n-method").getByRole("radio", { name: "Email", exact: true }).click();
  check("Email method without an email address cannot be saved", await tid("st-n-save").isDisabled());
  await page.locator("#st-n-name").fill("Ravi Kumar");
  await page.locator("#st-n-email").fill("ravi@example.com");
  await tid("st-n-method").getByRole("radio", { name: "SMS + Email" }).click();
  check("Send Test Message waits for Save", await tid("st-n-test").isDisabled());
  await tid("st-n-save").click();
  await settle(1200);
  const prof = await apiGet("/api/profile");
  v = await apiGet("/api/settings");
  check("Save & Connect saves name, phone (+91 added), email and method", prof.name === "Ravi Kumar" && prof.phone === "+919812345678" && prof.email === "ravi@example.com"
    && v.alerts.method === "both", `${JSON.stringify(prof)} ${v.alerts.method}`);
  check("Sidebar shows the saved name", /Ravi Kumar/.test(await text("aside, .sidebar")), await text("aside, .sidebar"));

  // ---------------------------------------------------------------- camera
  const devs = await withCamera(async () => {
    const d = await tid("st-device-select").locator("option").allTextContents();
    if (d.length >= 2) {
      await tid("st-device-select").selectOption({ index: 1 });
      await settle(400);
    }
    await snap("02c-camera-dialog");
    return d;
  });
  check("Camera Open shows the devices from this browser", devs.length >= 2 && devs[0] === "Default Camera", devs.join(" | "));
  check("Camera dialog closes", (await tid("st-camera-dialog").count()) === 0);
  check("Camera choice saved in this browser", !!(await page.evaluate(() => localStorage.getItem("shs-camera-device"))));
  check("Camera shows Disconnected while no camera streams", /Disconnected/.test(await ttext("st-camera-live")));
  const cam = await context.newPage();
  await cam.goto(`${base}/#/live-monitoring`, { waitUntil: "load" });
  await cam.waitForTimeout(6000);
  await settle(5500); // Settings refreshes every 5 s
  check("Camera shows Connected while Live Monitoring streams (from the backend session)", /Connected/.test((await ttext("st-camera-live")).replace("Disconnected", "")), await ttext("st-camera-live"));
  await snap("03-camera-connected");
  await cam.close();
  await settle(7000);
  check("Camera shows Disconnected after the camera stops", /Disconnected/.test(await ttext("st-camera-live")), await ttext("st-camera-live"));

  // ---------------------------------------------------------------- admin & security, system
  await tid("st-profile-edit").click();
  await settle(600);
  check("Edit opens the homeowner profile with name, home, email and phone", (await page.locator("#pf-name").inputValue()) === "Ravi Kumar" && (await page.locator("#pf-home").count()) === 1
    && (await page.locator("#pf-phone").inputValue()) === "+919812345678");
  await page.locator("#pf-home").fill("Rao Villa");
  await page.getByRole("button", { name: "Save profile" }).click();
  await settle(1200);
  check("Profile saved and shown", (await apiGet("/api/profile")).home === "Rao Villa" && /Ravi Kumar · Rao Villa/.test(await ttext("st-profile")), await ttext("st-profile"));
  check("System: backend and database connected", /Backend connected/.test(await ttext("st-system")) && /Database connected/.test(await ttext("st-system")));
  const h = await apiGet("/api/health");
  check("System overall status follows /api/health", h.recognition?.ready ? !/not running/.test(await ttext("st-overall")) : /Face recognition is not running/.test(await ttext("st-overall")), await ttext("st-overall"));
  await tid("st-theme").getByRole("radio", { name: "Light" }).click();
  await settle(800);
  check("Theme switch applies and is saved in this browser",
    (await page.evaluate(() => document.documentElement.dataset.theme)) === "light" && (await page.evaluate(() => localStorage.getItem("shs-theme"))) === "light");
  await closeAdvanced();
  lay = await layout();
  check("Light theme: fits too", lay.bad.length === 0 && lay.over <= 0, JSON.stringify(lay));
  await snap("04-light-theme");
  await openAdvanced();
  await tid("st-theme").getByRole("radio", { name: "Dark" }).click();
  await settle(600);

  // ---------------------------------------------------------------- advanced
  await clearToasts();
  await openAdvanced();
  v = await apiGet("/api/settings");
  const sysSel = (k) => tid(`st-sys-${k}-select`).inputValue();
  check("More settings: thresholds, HOLD timeout and retention from the backend",
    Number(await sysSel("recognized_at_similarity")) === v.system.recognized_at_similarity && Number(await sysSel("unknown_below_similarity")) === v.system.unknown_below_similarity
    && Number(await sysSel("hold_timeout_s")) === v.system.hold_timeout_s && Number(await sysSel("snapshot_retention_days")) === v.system.snapshot_retention_days);
  await tid("st-sys-hold_timeout_s-select").selectOption("120");
  await settle(900);
  check("HOLD timeout saved", (await apiGet("/api/settings")).system.hold_timeout_s === 120);
  check("Advanced: service form says not connected, nothing secret", /SMS \(MSG91\): Not connected · Email: Not connected/.test(await ttext("st-c-state"))
    && (await tid("st-c-msg91_authkey").getAttribute("type")) === "password" && (await tid("st-c-smtp_password").getAttribute("type")) === "password", await ttext("st-c-state"));
  check("Advanced: webhook explained without env names", /public https address/.test(await ttext("st-c-webhook")) && !/[A-Z]+_[A-Z]+/.test(await ttext("st-c-webhook")));
  await tid("st-c-msg91_authkey").fill("short");
  await tid("st-c-save").click();
  await settle(900);
  check("An invalid auth key is refused with a plain reason", /Not saved/.test(await toastText()), await toastText());
  await tid("st-c-msg91_authkey").fill("");
  lay = await page.evaluate(() => { const g = document.querySelector(".st-grid"); return { over: g.scrollHeight - g.clientHeight, doc: document.documentElement.scrollHeight - innerHeight }; });
  check("Advanced open: one page scrollbar (no nested ones)", lay.over > 0 && lay.doc <= 0 && (await layout()).bad.length === 0, JSON.stringify(lay));
  await tid("st-advanced").scrollIntoViewIfNeeded();
  await snap("05-advanced");
  check("Backup button present in Advanced", await tid("st-backup-btn").isEnabled());

  // ---------------------------------------------------------------- reload: values come back from the backend
  await page.reload({ waitUntil: "load" });
  await settle(3000);
  v = await apiGet("/api/settings");
  check("After a reload every control shows the saved backend value", ...(await shownMatches(v)));
  check("After a reload the notification details are shown", (await page.locator("#st-n-name").inputValue()) === "Ravi Kumar" && (await page.locator("#st-n-email").inputValue()) === "ravi@example.com"
    && (await methodShown()) === "SMS + Email");
  check("Saved values survived (relock 30 s, HOLD 2 min)", v.access.relock_seconds === 30 && v.system.hold_timeout_s === 120);
  const evs = (await apiGet("/api/events?type=settings&limit=80")).items.map((e) => e.data?.key);
  check("Every change is logged as a settings event", ["face_access_enabled", "relock_seconds", "manual_override_enabled", "auto_relock_enabled", "alert.notify_access_denied", "alert.alerts_enabled", "alert.method", "system.hold_timeout_s"]
    .every((k) => evs.includes(k)), evs.join(","));
  check("No admin token in the page", !(await page.content()).includes(TOKEN));
  // phone layout
  await page.setViewportSize({ width: 390, height: 844 });
  await settle(800);
  const mob = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, cards: [...document.querySelectorAll(".st3-card")].map((c) => Math.round(c.getBoundingClientRect().width)) }));
  check("Phone (390 px): one column, no sideways scrolling", mob.x <= 0 && mob.cards.every((w) => w === mob.cards[0]) && (await layout()).bad.length === 0, JSON.stringify(mob));
  await page.screenshot({ path: `${out}/06-phone.png`, fullPage: true });
  await page.setViewportSize({ width: 1366, height: 768 });

  const online = [];
  for (const p of ["Dashboard", "Live Monitoring", "Access Management", "Security Events", "Analytics"]) {
    await page.locator("nav a", { hasText: p }).first().click();
    await settle(p === "Dashboard" ? 2500 : 1500);
    if ((await ttext("backend-status")).replace(" · recognition off", "") === "System Online") online.push(p);
  }
  check("Pages 1–5 show System Online while the backend runs", online.length === 5, online.join(","));
}

check("No page errors", errors.filter((e) => !/Failed to load resource|ERR_CONNECTION_REFUSED|WebSocket connection/.test(e)).length === 0, errors.join(" | "));
console.log(JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
await browser.close();
