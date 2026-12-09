/**
 * Access Management (Page 3) end-to-end browser test against the REAL backend (headless Chromium).
 *
 * - The backend must be running with SHS_ADMIN_TOKEN set; pass the same token in env SHS_TEST_TOKEN.
 * - "Capture Photo" uses Chromium's built-in fake camera (--use-fake-device-for-media-stream), because the
 *   test machine has no webcam. The page still goes through real getUserMedia and real JPEG capture.
 * - The uploaded file is a generated test picture (no real face). Enrolment success therefore depends on
 *   face recognition being available; the test records what the backend actually answered.
 *
 * Usage: node scripts/access-test.mjs <baseUrl> <outDir> <dataDir>
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [base = "http://127.0.0.1:8000", out = "screenshots", dataDir = ""] = process.argv.slice(2);
const TOKEN = process.env.SHS_TEST_TOKEN;
if (!TOKEN) throw new Error("set SHS_TEST_TOKEN");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-zygote", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await context.grantPermissions(["camera"], { origin: base });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

const results = [];
let shot = 0;
const snap = async (name) => page.screenshot({ path: `${out}/${String(++shot).padStart(2, "0")}-${name}.png` });
const check = (name, ok, detail = "") => results.push({ test: name, result: ok ? "PASS" : "FAIL", detail });
const apiGet = async (path) => (await page.request.get(base + path)).json();
const members = async () => (await apiGet("/api/members")).items;
const toastText = async () => (await page.locator(".am-toast").last().textContent({ timeout: 8000 }).catch(() => "")) ?? "";
const dialog = () => page.locator('[role="dialog"]').last();

// a generated JPEG test picture (not a face), made in the browser
async function testJpeg(label, w = 900, h = 900) {
  const b64 = await page.evaluate(async ([label, w, h]) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#3b6fd8");
    grad.addColorStop(1, "#9b4dd8");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff";
    g.font = "bold 64px sans-serif";
    g.textAlign = "center";
    g.fillText("TEST IMAGE", w / 2, h / 2 - 20);
    g.font = "36px sans-serif";
    g.fillText(label, w / 2, h / 2 + 40);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (const x of buf) s += String.fromCharCode(x);
    return btoa(s);
  }, [label, w, h]);
  return Buffer.from(b64, "base64");
}

async function enterTokenIfAsked() {
  const tok = page.locator("#am-token");
  if (await tok.isVisible({ timeout: 2500 }).catch(() => false)) {
    await tok.fill(TOKEN);
    await page.getByRole("button", { name: "Continue" }).click();
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- 0. open page
await page.goto(`${base}/#/access-management`, { waitUntil: "load" });
await page.waitForTimeout(2500);
await snap("page-empty");
check("Page opens from URL and highlights sidebar item",
  (await page.locator('nav a[aria-current="page"]').textContent()).includes("Access Management") && (await page.locator(".family-card").count()) === 1);

// ---------------------------------------------------------------- 1-5. add member with upload, capture, change, remove, register
await page.getByRole("button", { name: "Add Member" }).click();
await page.locator("#am-name").fill("Amrutha S");
await page.locator("#am-rel").selectOption("Self (Homeowner)");
await snap("add-form-default-avatar");
check("Add Member form shows default avatar before a photo is chosen", (await page.locator('[data-testid="photo-preview"] svg[aria-label^="Default illustrated avatar"]').count()) === 1);

// invalid file is rejected in the browser
await page.locator('[data-testid="photo-input"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
await page.waitForTimeout(300);
const typeErr = await dialog().locator(".am-error").textContent().catch(() => "");
check("Unsupported file type is rejected with a message", /not a supported image/.test(typeErr ?? ""), typeErr ?? "");

// upload
await page.locator('[data-testid="photo-input"]').setInputFiles({ name: "upload-test.jpg", mimeType: "image/jpeg", buffer: await testJpeg("upload") });
await page.waitForTimeout(600);
await snap("add-form-uploaded-preview");
check("Uploaded photo is shown as preview", (await page.locator('[data-testid="photo-preview"] img[alt="Selected photo preview"]').count()) === 1,
  (await dialog().textContent()).match(/Photo selected · \d+ × \d+/)?.[0] ?? "");

// capture from webcam (Chromium fake camera)
await page.getByRole("button", { name: "Capture Photo" }).click();
await page.waitForTimeout(2500);
await snap("add-form-webcam-live");
await page.getByRole("button", { name: "Take Photo" }).click();
await page.waitForTimeout(600);
await snap("add-form-captured-preview");
const capturedText = await dialog().textContent();
check("Webcam capture replaces the preview", /Photo captured from webcam/.test(capturedText));

// remove selected photo -> back to avatar, then change to an uploaded one again
await page.getByRole("button", { name: "Remove Selected Photo" }).click();
check("Remove Selected Photo returns to default avatar", (await page.locator('[data-testid="photo-preview"] svg').count()) === 1);
await page.locator('[data-testid="photo-input"]').setInputFiles({ name: "upload-test.jpg", mimeType: "image/jpeg", buffer: await testJpeg("Amrutha S") });
await page.waitForTimeout(600);

// register -> backend (this laptop: no admin token prompt)
await page.getByRole("button", { name: "Register Member" }).click();
const asked = await enterTokenIfAsked();
check("Register on this laptop needs no admin token", !asked);
await page.waitForTimeout(1500);
const t1 = await toastText();
await snap("registered-toast");
let ms = await members();
const amrutha = ms.find((m) => m.name === "Amrutha S");
check("Member saved in database", !!amrutha && amrutha.relation === "Self (Homeowner)", JSON.stringify(amrutha));
const photoRes = amrutha ? await page.request.get(`${base}/api/members/${amrutha.id}/photo`) : null;
check("Photo stored and served by backend", photoRes?.status() === 200 && photoRes.headers()["content-type"] === "image/jpeg",
  `GET photo -> ${photoRes?.status()} ${photoRes?.headers()["content-type"]} ${(await photoRes?.body())?.length} bytes`);
const files = dataDir && existsSync(`${dataDir}/photos`) ? readdirSync(`${dataDir}/photos`) : [];
check("Photo file written to data/photos with a random name", files.length === 1 && /^m\d+-[0-9a-f]{16}\.jpg$/.test(files[0]), files.join(","));
check("Enrollment status reported truthfully", amrutha && (amrutha.enrolled ? /enrolled\./.test(t1) : /NOT enrolled/.test(t1)),
  `enrolled=${amrutha?.enrolled} error=${amrutha?.enroll_error} toast="${t1.trim()}"`);
check("Card shows the uploaded photo (not the avatar)", (await page.locator(`[data-member-id="${amrutha?.id}"] img[alt="Photo of Amrutha S"]`).count()) === 1);

// three more members without photos
for (const [n, rel] of [["Rohan S", "Brother"], ["Sneha R", "Sister"], ["Dhruv S", "Son"]]) {
  await page.getByRole("button", { name: "Add Member" }).click();
  await page.locator("#am-name").fill(n);
  await page.locator("#am-rel").selectOption(rel);
  await page.getByRole("button", { name: "Register Member" }).click();
  await enterTokenIfAsked();
  await page.waitForTimeout(900);
}
ms = await members();
check("Members without photo are saved and not enrolled", ["Rohan S", "Sneha R", "Dhruv S"].every((n) => ms.find((m) => m.name === n && !m.has_photo && !m.enrolled)));
await snap("four-members");

// ---------------------------------------------------------------- 9-10. edit details and update photo (webcam)
const rohan = ms.find((m) => m.name === "Rohan S");
await page.getByRole("button", { name: "Actions for Rohan S" }).click();
await page.getByRole("menuitem", { name: /^Edit details/ }).click();
await page.locator("#am-name").fill("Rohan Sharma");
await page.locator("#am-rel").selectOption("Other");
await page.getByLabel("Relationship (other)").fill("Cousin");
await page.getByRole("button", { name: "Capture Photo" }).click();
await page.waitForTimeout(2500);
await page.getByRole("button", { name: "Take Photo" }).click();
await page.waitForTimeout(500);
await snap("edit-with-captured-photo");
await page.getByRole("button", { name: "Save Changes" }).click();
await enterTokenIfAsked();
await page.waitForTimeout(1500);
const rohan2 = (await members()).find((m) => m.id === rohan.id);
check("Edit details saved", rohan2?.name === "Rohan Sharma" && rohan2?.relation === "Cousin", JSON.stringify({ name: rohan2?.name, relation: rohan2?.relation }));
check("Profile photo updated from webcam", rohan2?.has_photo === true && (await page.locator(`[data-member-id="${rohan.id}"] img`).count()) === 1);

// remove current photo
await page.getByRole("button", { name: "Actions for Rohan Sharma" }).click();
await page.getByRole("menuitem", { name: /^Edit details/ }).click();
await page.getByRole("button", { name: "Remove Current Photo" }).click();
await page.getByRole("button", { name: "Save Changes" }).click();
await page.waitForTimeout(1200);
const rohan3 = (await members()).find((m) => m.id === rohan.id);
check("Remove photo deletes it and returns to avatar", rohan3?.has_photo === false && (await page.locator(`[data-member-id="${rohan.id}"] svg[aria-label^="Default"]`).count()) === 1);

// retry enrollment (Amrutha has a stored photo)
if (amrutha && !amrutha.enrolled) {
  await page.getByRole("button", { name: "Actions for Amrutha S" }).click();
  await page.getByRole("menuitem", { name: "Retry enrollment" }).click();
  await page.waitForTimeout(1500);
  const t = await toastText();
  check("Retry enrollment reports the backend's answer", /Enrollment failed|still not enrolled|now enrolled/.test(t), t.trim());
}

// ---------------------------------------------------------------- 11. remove member
const dhruv = ms.find((m) => m.name === "Dhruv S");
await page.getByRole("button", { name: "Actions for Dhruv S" }).click();
await page.getByRole("menuitem", { name: "Remove registration" }).click();
await snap("remove-confirm");
await page.getByRole("button", { name: "Remove Registration" }).click();
await page.waitForTimeout(1200);
ms = await members();
check("Member removed from database", !ms.find((m) => m.id === dhruv.id) && (await page.locator(`[data-member-id="${dhruv.id}"]`).count()) === 0);

// ---------------------------------------------------------------- Page 3 is member-only now
const enr = async (id) => (await page.locator(`[data-testid="${id}"]`).textContent())?.trim();
const expPending = String(ms.filter((m) => m.has_photo && !m.enrolled).length), expNoPhoto = String(ms.filter((m) => !m.has_photo).length);
check("Enrollment Status counts match the database",
  (await enr("enr-registered")) === String(ms.length) && (await enr("enr-enrolled")) === String(ms.filter((m) => m.enrolled).length) && (await enr("enr-pending")) === expPending && (await enr("enr-nophoto")) === expNoPhoto,
  `${await enr("enr-registered")}/${await enr("enr-enrolled")}/${await enr("enr-pending")}/${await enr("enr-nophoto")}`);
check("Access Management has no settings, statistics or activity cards",
  (await page.locator(".am-settings-card, .am-stats-card, .am-activity-card").count()) === 0 && (await page.locator(".am-enroll-card, .am-guide-card").count()) === 2);
await snap("members-page");

// ---------------------------------------------------------------- 14. access control settings (Settings route)
await page.locator("nav a", { hasText: "Settings" }).click();
await page.waitForTimeout(1500);
const s0 = await apiGet("/api/access/settings");
await page.locator('[data-testid="st-relock-seconds"]').selectOption("5"); // the default is 10 s: change it to something else
await page.getByRole("switch", { name: "Face Recognition access", exact: true }).click();
await page.waitForTimeout(300);
const s0b = await apiGet("/api/access/settings");
await page.locator('[data-testid="st-save"]').click(); // main-page cards are saved with Save Changes
await page.waitForTimeout(1200);
const s1 = await apiGet("/api/access/settings");
const faceOffText = await page.locator(".st3-face").textContent();
await page.getByRole("switch", { name: "Face Recognition access", exact: true }).click();
await page.locator('[data-testid="st-save"]').click(); // main-page cards are saved with Save Changes
await page.waitForTimeout(1200);
const s2 = await apiGet("/api/access/settings");
check("Main-card changes wait for Save Changes", s0b.relock_seconds === s0.relock_seconds && s0b.face_access_enabled === s0.face_access_enabled, JSON.stringify(s0b));
check("Auto Lock seconds saved in backend", s0.relock_seconds === 10 && s1.relock_seconds === 5 && (await apiGet("/api/door")).relock_seconds === 5, `${s0.relock_seconds} -> ${s1.relock_seconds}`);
check("Face Recognition switch saved in backend (off, then on)", s1.face_access_enabled === false && s2.face_access_enabled === true && /wait for your approval/.test(faceOffText));
const settingEvents = (await apiGet("/api/events?type=settings&limit=10")).items.length;
check("Setting changes are logged as events", settingEvents >= 3, `${settingEvents} settings events`);

// manual override: unlock now (More settings)
await page.locator('[data-testid="st-advanced-toggle"]').click();
await page.waitForTimeout(1200);
await page.getByRole("button", { name: "Unlock now…" }).click();
await page.locator("#am-note").fill("browser test of manual override");
await snap("manual-override-dialog");
await page.getByRole("button", { name: "Unlock Door" }).click();
await page.waitForTimeout(1200);
const door1 = await apiGet("/api/door");
const dec = (await apiGet("/api/access/decisions?limit=1")).items[0];
check("Manual override: AccessEngine recorded MANUAL ALLOW, then door unlocked",
  door1.state === "UNLOCKED" && dec?.outcome === "ALLOW" && dec?.kind === "MANUAL" && dec?.reason.includes("browser test"), `door=${door1.state} decision=${dec?.id} ${dec?.kind} ${dec?.outcome}`);
await page.waitForTimeout(1500);
await snap("after-override");

// manual override off -> link hidden, backend refuses
await page.getByRole("switch", { name: "Manual Override", exact: true }).click();
await page.waitForTimeout(800);
const refused = await page.request.post(`${base}/api/access/manual-unlock`, { headers: { Authorization: `Bearer ${TOKEN}` }, data: { note: "should be refused" } });
check("Manual Override off: backend refuses manual unlock", refused.status() === 409 && (await page.getByRole("button", { name: "Unlock now…" }).count()) === 0, `HTTP ${refused.status()}`);
await page.getByRole("switch", { name: "Manual Override", exact: true }).click();
await page.waitForTimeout(800);

// auto relock after 10 s
await page.waitForTimeout(9500);
check("Door relocks automatically after the configured time", (await apiGet("/api/door")).state === "LOCKED");

// ---------------------------------------------------------------- 12-13. activity (Security Events) + statistics (Analytics)
await page.locator("nav a", { hasText: "Security Events" }).click();
await page.waitForTimeout(1500);
await page.getByRole("tab", { name: "Access Decisions" }).click();
await page.waitForTimeout(1200);
check("Security Events shows the manual override record", /Manual Override Unlock/.test(await page.locator(".se-table-card").textContent()));
await page.locator("tr.se-row", { hasText: "Manual Override Unlock" }).first().click();
await page.waitForTimeout(1000);
check("Its detail shows the AccessEngine decision", /MANUAL|manual/.test(await page.locator('[data-testid="se-detail"]').textContent()));
await snap("security-events");
await page.keyboard.press("Escape");
await page.waitForTimeout(500);
await page.locator("nav a", { hasText: "Analytics" }).click();
await page.waitForTimeout(1500);
// Page 5 replaced the interim statistics card: the Analytics KPI must match /api/analytics.
const wk = await apiGet("/api/analytics?range=7d");
const uiTotal = await page.locator('[data-testid="an-kpi-total"]').textContent();
check("Statistics come from backend records", String(wk.totals.total) === uiTotal?.trim() && wk.totals.authorized >= 1, JSON.stringify(wk.totals));
const day = await apiGet("/api/analytics?range=24h");
await page.getByRole("radio", { name: "24H" }).click();
await page.waitForTimeout(1000);
check("Time filter re-fetches statistics", (await page.locator('[data-testid="an-kpi-total"]').textContent())?.trim() === String(day.totals.total));
await snap("analytics");
await page.locator("nav a", { hasText: "Settings" }).click();
await page.waitForTimeout(1500);
await snap("settings");
await page.locator("nav a", { hasText: "Access Management" }).click();
await page.waitForTimeout(1500);
await snap("page-final");

// ---------------------------------------------------------------- other pages still open
await page.locator("nav a", { hasText: "Dashboard" }).click();
await page.waitForTimeout(4000);
await snap("dashboard");
await page.locator("nav a", { hasText: "Live Monitoring" }).click();
await page.waitForTimeout(3000);
await snap("live-monitoring");
await page.locator("nav a", { hasText: "Access Management" }).click();
await page.waitForTimeout(1500);
check("Navigation Dashboard -> Live Monitoring -> Access Management", (await page.locator(".family-card").count()) === 1);

console.log(JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
await browser.close();
