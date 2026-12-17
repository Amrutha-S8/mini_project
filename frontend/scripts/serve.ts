/**
 * Static server for /dist with local backend reverse proxy (/api, /ws, /pair, /approval -> 127.0.0.1:8000).
 * Listens strictly on loopback (127.0.0.1 and ::1) so port 8000 and the WhatsApp bridge never face the internet.
 */
import { join, normalize } from "node:path";

const root = join(import.meta.dir, "..", "dist");
const port = Number(process.argv[2] ?? process.env.PORT ?? 5173);
const backendHttp = (process.env.SHS_BACKEND_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
const backendWs = backendHttp.replace(/^http/, "ws");
const PROXY_PREFIXES = ["/api/", "/pair/", "/approval/"];
const HOP_BY_HOP = ["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "content-encoding", "content-length"];

type WsProxyData = { path: string; cookie: string; origin: string; host: string; xff: string; proto: string };

const safeCode = (c: number) => (c === 1000 || (c >= 3000 && c <= 4999) ? c : 1000);

const handler = {
  async fetch(req: Request, srv: Bun.Server<WsProxyData>) {
    const url = new URL(req.url);
    const reqHost = (req.headers.get("host") ?? "").split(":")[0].toLowerCase();
    const isLocalHost = reqHost === "127.0.0.1" || reqHost === "localhost" || reqHost === "::1" || reqHost === "[::1]";

    if (url.pathname.startsWith("/ws/")) {
      const upgraded = srv.upgrade(req, {
        data: {
          path: url.pathname + url.search,
          cookie: req.headers.get("cookie") ?? "",
          origin: req.headers.get("origin") ?? "",
          host: req.headers.get("host") ?? `127.0.0.1:${port}`,
          xff: req.headers.get("x-forwarded-for") ?? (isLocalHost ? "" : "tunnel"),
          proto: req.headers.get("x-forwarded-proto") ?? (isLocalHost ? "http" : "https"),
        },
      });
      return upgraded ? undefined : new Response("WebSocket upgrade failed", { status: 400 });
    }

    if (PROXY_PREFIXES.some((p) => url.pathname.startsWith(p))) {
      const headers = new Headers(req.headers);
      headers.delete("accept-encoding");
      if (!isLocalHost && !headers.has("x-forwarded-for")) headers.set("x-forwarded-for", "tunnel");
      if (!isLocalHost && !headers.has("x-forwarded-proto")) headers.set("x-forwarded-proto", "https");
      try {
        const upstream = await fetch(backendHttp + url.pathname + url.search, {
          method: req.method,
          headers,
          body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer(),
          redirect: "manual",
        });
        const payload = await upstream.arrayBuffer();
        const respHeaders = new Headers(upstream.headers);
        for (const h of HOP_BY_HOP) respHeaders.delete(h);
        respHeaders.set("content-length", String(payload.byteLength));
        return new Response(payload, { status: upstream.status, headers: respHeaders });
      } catch {
        const errBody = JSON.stringify({ detail: "Backend unavailable" });
        return new Response(errBody, {
          status: 502,
          headers: { "content-type": "application/json", "content-length": String(errBody.length) },
        });
      }
    }

    const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    let file = Bun.file(join(root, rel === "/" ? "index.html" : rel));
    if (!(await file.exists())) file = Bun.file(join(root, "index.html"));
    return new Response(file);
  },
  websocket: {
    open(clientWs: Bun.ServerWebSocket<WsProxyData>) {
      const d = clientWs.data;
      const headers: Record<string, string> = {
        host: d.host,
        "x-forwarded-proto": d.proto,
      };
      if (d.xff) headers["x-forwarded-for"] = d.xff;
      if (d.cookie) headers.cookie = d.cookie;
      if (d.origin) headers.origin = d.origin;
      const upstream = new WebSocket(backendWs + d.path, { headers } as never);
      const pending: (string | ArrayBuffer)[] = [];
      (clientWs as unknown as { _up?: WebSocket; _q?: typeof pending })._up = upstream;
      (clientWs as unknown as { _q?: typeof pending })._q = pending;
      upstream.binaryType = "arraybuffer";
      upstream.addEventListener("open", () => {
        while (pending.length) upstream.send(pending.shift()!);
      });
      upstream.addEventListener("message", (ev) => {
        if (clientWs.readyState === 1) clientWs.send(ev.data as string | ArrayBuffer);
      });
      upstream.addEventListener("close", (ev) => {
        try { clientWs.close(safeCode(ev.code), ev.reason); } catch { /* already closed */ }
      });
      upstream.addEventListener("error", () => {
        try { clientWs.close(1000, "upstream error"); } catch { /* already closed */ }
      });
    },
    message(clientWs: Bun.ServerWebSocket<WsProxyData>, msg: string | Buffer) {
      const holder = clientWs as unknown as { _up?: WebSocket; _q?: (string | ArrayBuffer | Uint8Array)[] };
      const up = holder._up;
      if (up && up.readyState === 1) up.send(msg as string | ArrayBuffer);
      else if (holder._q) holder._q.push(msg as string | ArrayBuffer);
    },
    close(clientWs: Bun.ServerWebSocket<WsProxyData>, code: number, reason: string) {
      const up = (clientWs as unknown as { _up?: WebSocket })._up;
      if (up && up.readyState <= 1) {
        try { up.close(safeCode(code), reason); } catch { /* ignore invalid state/code */ }
      }
    },
  },
};

const servers: Bun.Server<WsProxyData>[] = [Bun.serve<WsProxyData>({ port, hostname: "127.0.0.1", ...handler })];
try {
  servers.push(Bun.serve<WsProxyData>({ port, hostname: "::1", ...handler }));
} catch {
  /* IPv6 loopback optional on hosts with IPv6 disabled */
}

console.log(`Serving dist/ at http://${servers[0].hostname}:${servers[0].port} (proxying API/WS -> ${backendHttp})`);
