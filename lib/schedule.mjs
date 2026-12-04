// Shared by server.mjs (local) and netlify/functions/schedule.mjs (hosted).
// Reads slot data embedded in codepnation.com's page. Unofficial: if their page
// format changes, parseSlots() is the only thing to fix.
export const SOURCE = "https://www.codepnation.com/rocket-league-tournaments";

export function parseSlots(html) {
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

export async function fetchSchedule() {
  const r = await fetch(SOURCE, { headers: { "User-Agent": "rl-tournament-hub/0.1 (personal project)" } });
  if (!r.ok) throw new Error("source HTTP " + r.status);
  return { fetchedAt: new Date().toISOString(), source: SOURCE, slots: parseSlots(await r.text()) };
}
