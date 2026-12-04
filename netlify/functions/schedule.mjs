import { fetchSchedule } from "../../lib/schedule.mjs";

// Netlify's CDN caches the response for 30 min (and serves stale for a day if the source
// is down), so the unofficial source is hit rarely no matter how many visitors there are.
export default async () => {
  try {
    return new Response(JSON.stringify(await fetchSchedule()), { headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
      "Netlify-CDN-Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400, stale-if-error=86400",
    } });
  } catch (e) {
    return new Response("Schedule source unavailable: " + e.message, { status: 502,
      headers: { "Cache-Control": "no-store" } });
  }
};

export const config = { path: "/api/schedule" };
