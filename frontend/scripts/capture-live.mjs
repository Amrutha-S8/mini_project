/**
 * Live Monitoring browser test (headless Chromium).
 *
 * Chromium's built-in *fake camera device* (--use-fake-device-for-media-stream) stands in for a webcam,
 * because the CI/sandbox machine has no camera. The page still goes through real getUserMedia, real
 * frame capture and the real backend WebSocket.
 *
 * Usage: node scripts/capture-live.mjs <url> <outDir> [label] [waitMs] [shots] [--deny]
 * Prints a JSON report (page state, console errors, WebSocket traffic counts).
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const [url = "http://127.0.0.1:8000/#/live-monitoring", out = "screenshots", label = "live", waitMs = "8000", shots = "1"] = process.argv.slice(2);
const deny = process.argv.includes("--deny");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-crash-reporter", "--no-zygote",
    "--use-fake-device-for-media-stream",
    ...(deny ? [] : ["--use-fake-ui-for-media-stream"]),
  ],
});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
if (deny) await context.grantPermissions([]); // no grant: the request is rejected
else if (url.startsWith("file:")) await context.grantPermissions(["camera"]); // file:// has no origin
else await context.grantPermissions(["camera"], { origin: new URL(url).origin });
const page = await context.newPage();
const errors = [];
const ws = { sentBinary: 0, received: 0, types: {} };
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
const failed = [];
page.on("response", (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
page.on("websocket", (sock) => {
  sock.on("framesent", (f) => typeof f.payload !== "string" && ws.sentBinary++);
  sock.on("framereceived", (f) => {
    ws.received++;
    try {
      const t = JSON.parse(f.payload).type;
      ws.types[t] = (ws.types[t] ?? 0) + 1;
    } catch {}
  });
});
await page.goto(url, { waitUntil: "domcontentloaded" });
const reports = [];
for (let i = 1; i <= Number(shots); i++) {
  await page.waitForTimeout(Number(waitMs));
  const state = await page.evaluate(() => {
    const v = document.querySelector("video");
    const txt = (sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.trim());
    return {
      videoPlaying: !!v && !v.paused && v.readyState >= 2,
      videoSize: v ? `${v.videoWidth}x${v.videoHeight}` : null,
      faceBoxes: [...document.querySelectorAll(".face-box")].map((b) => ({ status: b.dataset.status, label: b.textContent.trim() })),
      banners: txt("[role=status], .test-double-banner"),
      cameraStatus: document.querySelector('[aria-label="Camera status"]')?.innerText.replace(/\s+/g, " "),
      securityStatus: document.querySelector('[aria-label="Security status"]')?.innerText.replace(/\s+/g, " "),
      alert: document.querySelector('[aria-label="Suspicious activity alert"]')?.innerText.replace(/\s+/g, " "),
      activity: txt(".activity-row").slice(0, 8),
    };
  });
  const name = Number(shots) > 1 ? `${label}-${i}.png` : `${label}.png`;
  await page.screenshot({ path: `${out}/${name}` });
  reports.push({ shot: name, ...state });
}
console.log(JSON.stringify({ reports, ws, errors, failed }, null, 1));
await browser.close();
