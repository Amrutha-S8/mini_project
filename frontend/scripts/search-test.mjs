/**
 * Security Events search, custom date/time window and filtered CSV export (headless Chromium, real backend,
 * DB from backend/tests/seed_security_events.py). Every on-screen count is compared with the API.
 * Usage: node scripts/search-test.mjs <baseUrl> <outDir>
 */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--no-zygote"] });
const [base = "http://127.0.0.1:8000", out = "search"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const results = [];
const check = (name, ok, detail = "") => results.push({ test: name, result: ok ? "PASS" : "FAIL", detail: String(detail).slice(0, 300) });
const apiGet = async (p) => (await page.request.get(base + p)).json();
const settle = (ms) => page.waitForTimeout(ms);
const showing = async () => (await page.locator('[data-testid="se-showing"]').innerText()).trim();
let shot = 0;
const snap = (n) => page.screenshot({ path: `${out}/${String(++shot).padStart(2, "0")}-${n}.png` });

await page.goto(base + "/#/security-events", { waitUntil: "load" });
await settle(2500);
await page.getByRole("combobox", { name: "Time range" }).selectOption("all");
await settle(1500);
const all = await apiGet("/api/security/events?range=all&category=all&page_size=7");
check("All-time list matches API", (await showing()).includes(`of ${all.total} events`), await showing());

// search
await page.getByTestId("se-search").fill("unknown");
await settle(1200);
const s1 = await apiGet("/api/security/events?range=all&category=all&q=unknown&page_size=7");
check("Search narrows the list (API total)", s1.total > 0 && s1.total < all.total && (await showing()).includes(`of ${s1.total} events`), `${await showing()} / ${s1.total}`);
const firstId = Number(await page.locator("tr[data-event-id]").first().getAttribute("data-event-id"));
check("First row equals API first item", firstId === s1.items[0].id, `${firstId} vs ${s1.items[0].id}`);
await snap("search");

// search + tab
await page.getByRole("tab", { name: /Access Decisions/ }).click();
await settle(1200);
const s2 = await apiGet("/api/security/events?range=all&category=access&q=unknown&page_size=7");
check("Search combines with the category tab", (await showing()).includes(`of ${s2.total} events`) || (s2.total === 0 && (await showing()) === "0 events"), `${await showing()} / ${s2.total}`);
await page.getByRole("tab", { name: /All Events/ }).click();
await settle(800);

// export with search
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Export/ }).click()]);
const path = `${out}/export-search.csv`;
await dl.saveAs(path);
const lines = readFileSync(path, "utf8").trim().split(/\r?\n/);
check("CSV export uses the search", lines.length - 1 === s1.total && dl.suggestedFilename().includes("-search-"), `${lines.length - 1} rows vs ${s1.total}, ${dl.suggestedFilename()}`);

// no matches
await page.getByTestId("se-search").fill("zz-no-such-event");
await settle(1200);
check("No-match message", (await page.locator("td[role=status]").innerText()).includes("No events match"));
await page.getByRole("button", { name: "Clear search" }).click();
await settle(1200);
check("Clearing the search restores the list", (await showing()).includes(`of ${all.total} events`), await showing());

// custom window: the hour around the newest seeded attempt
const newest = all.items[0].created_at;
await page.getByRole("combobox", { name: "Time range" }).selectOption("custom");
await settle(500);
const fmt = (sec) => { const d = new Date(sec * 1000); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const from = Math.floor((newest - 3 * 3600) / 60) * 60;
await page.locator("#se-from").fill(fmt(from));
await page.locator("#se-to").fill("");
await page.getByRole("button", { name: "Apply" }).click();
await settle(2000);
const cw = await apiGet(`/api/security/events?range=custom&from_ts=${from}&category=all&page_size=7`);
const cs = await apiGet(`/api/security/summary?range=custom&from_ts=${from}`);
check("Custom window list matches API", (await showing()).includes(`of ${cw.total} events`) || (cw.total === 0 && (await showing()) === "0 events"), `${await showing()} / ${cw.total}`);
const totalCard = await page.locator(".se-stat").first().innerText();
check("Stat cards use the custom window", totalCard.includes(String(cs.total)), `${totalCard.replace(/\n/g, " ")} / ${cs.total}`);
const label = await page.getByRole("combobox", { name: "Time range" }).locator("option:checked").innerText();
check("Range select shows the custom window", label.includes("now"), label);
const [dl2] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Export/ }).click()]);
await dl2.saveAs(`${out}/export-window.csv`);
const l2 = readFileSync(`${out}/export-window.csv`, "utf8").trim().split(/\r?\n/);
check("CSV export uses the custom window", l2.length - 1 === cw.total, `${l2.length - 1} vs ${cw.total}`);
await snap("custom-window");

// invalid window is refused in the dialog
await page.getByRole("button", { name: "Change the custom range" }).click();
await settle(400);
await page.locator("#se-to").fill(fmt(from - 3600));
check("End before start is refused", await page.getByRole("button", { name: "Apply" }).isDisabled());
await page.getByRole("button", { name: "Cancel" }).click();

// responsive
for (const [w, h] of [[1024, 768], [390, 844]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(700);
  const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  const box = await page.getByTestId("se-search").boundingBox();
  check(`Search usable at ${w}x${h}`, !over && box && box.width >= 120, box && box.width);
  await snap(`search-${w}`);
}
check("No page errors", errors.filter((e) => !/Failed to load resource/.test(e)).length === 0, errors.join(" | "));
console.log(JSON.stringify({ results }, null, 1));
await browser.close();
