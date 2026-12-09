// The source site blocks requests from cloud servers (HTTP 403), so Netlify can't fetch it directly.
// A GitHub Action (.github/workflows/schedule.yml) refreshes schedule.json on the `data` branch
// every 30 minutes; this function serves that snapshot.
const SNAPSHOT = "https://raw.githubusercontent.com/bepahol/rocket-league-tourney-schedule/data/schedule.json";
const STALE_AFTER_MS = 3 * 60 * 60 * 1000;

export default async () => {
  try {
    const r = await fetch(SNAPSHOT);
    if (!r.ok) throw new Error("snapshot HTTP " + r.status + " (has the GitHub Action run yet?)");
    const data = await r.json();
    if (Date.now() - new Date(data.fetchedAt) > STALE_AFTER_MS) data.stale = true;
    return new Response(JSON.stringify(data), { headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
      "Netlify-CDN-Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400",
    } });
  } catch (e) {
    return new Response("Schedule source unavailable: " + e.message, { status: 502,
      headers: { "Cache-Control": "no-store" } });
  }
};

export const config = { path: "/api/schedule" };
