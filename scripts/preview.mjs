import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const outputRoot = resolve(process.cwd(), ".output");
const publicRoot = resolve(outputRoot, "public");
const workerEntry = resolve(outputRoot, "server/index.mjs");
const worker = (await import(pathToFileURL(workerEntry).href)).default;

function argument(name, fallback) {
  const exactIndex = process.argv.indexOf(`--${name}`);
  if (exactIndex >= 0 && process.argv[exactIndex + 1]) return process.argv[exactIndex + 1];
  const inline = process.argv.find((value) => value.startsWith(`--${name}=`));
  return inline ? inline.slice(name.length + 3) : fallback;
}

const host = argument("host", "127.0.0.1");
const port = Number(argument("port", process.env.PORT || "4173"));
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("رقم منفذ المعاينة غير صالح");
}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

function cacheHeaders(pathname) {
  if (pathname === "/sw.js") {
    return {
      "cache-control": "no-cache, no-store, must-revalidate",
      "service-worker-allowed": "/",
    };
  }
  if (pathname === "/manifest.webmanifest") return { "cache-control": "no-cache" };
  if (pathname.startsWith("/assets/") || pathname.startsWith("/icons/")) {
    return { "cache-control": "public, max-age=31536000, immutable" };
  }
  return {};
}

async function fetchAsset(request) {
  const pathname = decodeURIComponent(new URL(request.url).pathname);
  const filePath = resolve(publicRoot, pathname.replace(/^\/+/, ""));
  const escapedRoot = relative(publicRoot, filePath);
  if (escapedRoot.startsWith(`..${sep}`) || escapedRoot === "..") {
    return new Response("Not found", { status: 404 });
  }

  try {
    const details = await stat(filePath);
    if (!details.isFile()) return new Response("Not found", { status: 404 });
    return new Response(request.method === "HEAD" ? null : await readFile(filePath), {
      headers: {
        "content-type": contentTypes[extname(filePath)] || "application/octet-stream",
        ...cacheHeaders(pathname),
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

const server = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method || "GET";
    const request = new Request(`http://${host}:${port}${incoming.url || "/"}`, {
      method,
      headers: incoming.headers,
      body: method === "GET" || method === "HEAD" ? undefined : incoming,
      duplex: method === "GET" || method === "HEAD" ? undefined : "half",
    });
    const pending = [];
    const response = await worker.fetch(
      request,
      { ASSETS: { fetch: fetchAsset } },
      { waitUntil: (promise) => pending.push(promise) },
    );
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(method === "HEAD" ? undefined : Buffer.from(await response.arrayBuffer()));
    void Promise.allSettled(pending);
  } catch (error) {
    console.error(error);
    outgoing.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    outgoing.end("تعذرت معاينة التطبيق");
  }
});

server.listen(port, host, () => {
  console.log(`قوائم متاح للمعاينة على http://${host}:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
