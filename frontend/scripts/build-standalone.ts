/**
 * Single-file build: the whole app (all six pages) in one HTML file that opens by double-click, as an offline preview.
 * Run `bun run build` first (it produces dist/assets/app.css).
 *
 * Usage: bun run scripts/build-standalone.ts [outFile]
 *
 * Opened from disk (file://) the page cannot use the backend: the browser sends Origin "null", which the backend
 * does not allow. Every page then says the backend is offline. For real use open http://127.0.0.1:8000.
 */
import { readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const out = process.argv[2] ?? join(root, "dist", "smart-home-security-standalone.html");
const tmp = join(root, ".standalone");

await rm(tmp, { recursive: true, force: true });
const result = await Bun.build({
  entrypoints: [join(root, "src/main.tsx")],
  outdir: tmp,
  target: "browser",
  format: "esm",
  minify: true,
  splitting: false, // one script, no chunk files to load
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

const b64 = async (p: string) => Buffer.from(await readFile(p)).toString("base64");
let js = await readFile(join(tmp, "main.js"), "utf8");
const glb = `data:model/gltf-binary;base64,${await b64(join(root, "public/models/LeePerrySmith.glb"))}`;
if (!js.includes("./models/LeePerrySmith.glb")) throw new Error("model path not found in bundle");
js = js.split("./models/LeePerrySmith.glb").join(glb).replace(/<\/script/gi, "<\\/script");

let css = await readFile(join(root, "dist/assets/app.css"), "utf8");
const font = `data:font/woff2;base64,${await b64(join(root, "public/fonts/InterVariable.woff2"))}`;
if (!css.includes("../fonts/InterVariable.woff2")) throw new Error("font path not found in CSS");
css = css.split("../fonts/InterVariable.woff2").join(font);

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<meta name="color-scheme" content="dark light"/>
<title>Smart Home Security</title>
<!-- Standalone build: Dashboard + Live Monitoring. Live Monitoring connects to the backend at http://127.0.0.1:8000. -->
<style>${css}</style>
</head>
<body><div id="app"></div>
<script type="module">${js}</script>
</body></html>
`;
await writeFile(out, html);
await rm(tmp, { recursive: true, force: true });
console.log(`${out} ${(html.length / 1024 / 1024).toFixed(2)} MB`);
