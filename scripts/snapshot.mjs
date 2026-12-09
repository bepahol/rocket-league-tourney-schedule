// Run by the GitHub Action: downloads the schedule and writes it to the path given as argv[2].
import { writeFile } from "node:fs/promises";
import { fetchSchedule } from "../lib/schedule.mjs";

const out = process.argv[2] || "schedule.json";
const data = await fetchSchedule();
if (!data.slots.length) throw new Error("source returned zero slots; refusing to publish an empty snapshot");
await writeFile(out, JSON.stringify(data));
console.log(`wrote ${data.slots.length} slots to ${out}`);
