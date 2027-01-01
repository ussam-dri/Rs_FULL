import fs from "node:fs";

const res = await fetch("https://resto.oussama-driouich.link/");
const html = await res.text();
const catMap = {};
for (const m of html.matchAll(/id:"(30000000-[0-9a-f-]+)",name_fr:"([^"]+)"/g)) {
  catMap[m[1]] = m[2];
}
const seen = new Set();
const items = [];
for (const m of html.matchAll(
  /id:"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})",category_id:"(30000000-[0-9a-f-]+)",name_fr:"([^"]+)"/g,
)) {
  if (seen.has(m[1])) continue;
  seen.add(m[1]);
  items.push({ id: m[1], cat: catMap[m[2]] || "?", name: m[3] });
}
items.sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
const lines = items.map((it) => `${it.cat} | ${it.name} | ${it.id}`);
fs.writeFileSync("scripts/live-items.txt", lines.join("\n") + "\n", "utf8");
console.log(`Saved ${items.length} live items to scripts/live-items.txt`);
