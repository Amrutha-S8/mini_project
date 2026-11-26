/**
 * Build script (Bun).
 *
 * 1. Compiles Tailwind CSS v4 (standalone CLI, or @tailwindcss/cli via npx if installed).
 * 2. Bundles the TypeScript/TSX app with Bun's bundler.
 * 3. Copies /public and index.html into /dist.
 *
 * Usage: bun run scripts/build.ts [--dev]
 */
import { $ } from "bun";
import { cp, mkdir, rm, readFile, writeFile, access } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const dist = join(root, "dist");
const dev = process.argv.includes("--dev");

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function tailwind(input: string, output: string) {
  const local = process.env.TAILWIND_BIN ?? join(root, "tools", "tailwindcss");
  const minify = dev ? [] : ["--minify"];
  if (await exists(local)) {
    await $`${local} -i ${input} -o ${output} ${minify}`.cwd(root).quiet();
  } else {
    await $`npx @tailwindcss/cli -i ${input} -o ${output} ${minify}`.cwd(root).quiet();
  }
}

const started = performance.now();
await rm(dist, { recursive: true, force: true });
await mkdir(join(dist, "assets"), { recursive: true });

await tailwind(join(root, "src/styles.css"), join(dist, "assets/app.css"));

const result = await Bun.build({
  entrypoints: [join(root, "src/main.tsx")],
  outdir: join(dist, "assets"),
  target: "browser",
  format: "esm",
  minify: !dev,
  sourcemap: dev ? "inline" : "none",
  splitting: true,
  naming: { entry: "[name].[ext]", chunk: "[name]-[hash].[ext]", asset: "[name]-[hash].[ext]" },
  define: { "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production") },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

await cp(join(root, "public"), dist, { recursive: true });
const html = await readFile(join(root, "index.html"), "utf8");
await writeFile(join(dist, "index.html"), html);

const sizes = result.outputs.map((o) => `${o.path.replace(root + "/", "")} ${(o.size / 1024).toFixed(0)} kB`);
console.log(sizes.join("\n"));
console.log(`Built ${dev ? "(dev)" : "(production)"} in ${(performance.now() - started).toFixed(0)} ms -> dist/`);
