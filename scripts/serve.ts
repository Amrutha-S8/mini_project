/**
 * Minimal static server for /dist (Bun). Usage: bun run scripts/serve.ts [port]
 */
import { join, normalize } from "node:path";

const root = join(import.meta.dir, "..", "dist");
const port = Number(process.argv[2] ?? process.env.PORT ?? 5173);

const server = Bun.serve({
  port,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    const path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    let file = Bun.file(join(root, path === "/" ? "index.html" : path));
    if (!(await file.exists())) file = Bun.file(join(root, "index.html"));
    return new Response(file);
  },
});

console.log(`Serving dist/ at http://${server.hostname}:${server.port}`);
