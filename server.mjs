// Local dev server: serves ./site and GET /api/schedule (cached 30 min). Hosted version: netlify/functions.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchSchedule } from "./lib/schedule.mjs";

const TTL = 30 * 60 * 1000;
const PORT = process.env.PORT || 8000;
const ROOT = fileURLToPath(new URL("./site/", import.meta.url));
let cache = { at: 0, body: null };

async function getSchedule() {
  if (cache.body && Date.now() - cache.at < TTL) return cache.body;
  try {
    cache = { at: Date.now(), body: await fetchSchedule() };
  } catch (e) {
    if (!cache.body) throw e;           // serve stale data if the source is down
    cache.body.stale = true; cache.body.error = String(e.message);
  }
  return cache.body;
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/api/schedule") {
      const body = await getSchedule();
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" });
      return res.end(JSON.stringify(body));
    }
    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const full = normalize(join(ROOT, rel));
    if (!full.startsWith(normalize(ROOT))) throw new Error("bad path");
    const file = await readFile(full);
    res.writeHead(200, { "Content-Type": TYPES[extname(full)] || "application/octet-stream" });
    res.end(file);
  } catch (e) {
    res.writeHead(url.pathname === "/api/schedule" ? 502 : 404, { "Content-Type": "text/plain" });
    res.end(url.pathname === "/api/schedule" ? "Schedule source unavailable: " + e.message : "Not found");
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
