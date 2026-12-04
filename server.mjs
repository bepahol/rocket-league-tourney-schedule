// Tiny dependency-free server: serves ./site and GET /api/schedule (live slots).
// Slots are read from codepnation.com's embedded page data and cached for 30 min.
// Unofficial source: if their page format changes, parseSlots() is the only thing to fix.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE = "https://www.codepnation.com/rocket-league-tournaments";
const TTL = 30 * 60 * 1000;
const PORT = process.env.PORT || 8000;
const ROOT = fileURLToPath(new URL("./site/", import.meta.url));
let cache = { at: 0, body: null };

function parseSlots(html) {
  const key = '\\"slots\\":[';
  const i = html.indexOf(key);
  if (i < 0) throw new Error("slots not found (source page format changed?)");
  const start = i + key.length - 1;
  let depth = 0, end = -1;
  for (let j = start; j < html.length; j++) {
    const c = html[j];
    if (c === "[") depth++;
    else if (c === "]" && --depth === 0) { end = j + 1; break; }
  }
  if (end < 0) throw new Error("unterminated slots array");
  const slots = JSON.parse(html.slice(start, end).replace(/\\"/g, '"').replace(/\\/g, "\\"));
  return slots.map(s => ({ region: s.region, title: s.title, teamSize: s.teamSize, ranked: !!s.isRanked,
    startsAt: s.startsAt, secondChanceAt: s.secondChanceAt, bracketSize: s.bracketSize }));
}

async function getSchedule() {
  if (cache.body && Date.now() - cache.at < TTL) return cache.body;
  try {
    const r = await fetch(SOURCE, { headers: { "User-Agent": "rl-tournament-hub/0.1 (personal project)" } });
    if (!r.ok) throw new Error("source HTTP " + r.status);
    const slots = parseSlots(await r.text());
    cache = { at: Date.now(), body: { fetchedAt: new Date().toISOString(), source: SOURCE, slots } };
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
