import fs from "node:fs";
import path from "node:path";

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQ = !inQ;
      continue;
    }
    if (ch === "," && !inQ) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const menuDir = path.join(process.cwd(), "src", "assets", "menu");
const assetByUuid = {};
for (const f of fs.readdirSync(menuDir).filter((x) => x.endsWith(".asset.json"))) {
  const meta = JSON.parse(fs.readFileSync(path.join(menuDir, f), "utf8"));
  assetByUuid[path.basename(meta.original_filename, ".webp")] = meta.url;
}

const csvPath = "c:\\Users\\oussama\\Downloads\\dar_idtnaine_menu_brouillon.csv";
const csv = fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "");
const rows = csv
  .split(/\r?\n/)
  .slice(1)
  .filter(Boolean)
  .map((line) => {
    const [id, name] = parseCsvLine(line);
    return { id: id.trim(), name: (name || "").trim(), url: assetByUuid[id.trim()] };
  })
  .filter((r) => r.url);

const res = await fetch("https://resto.oussama-driouich.link/");
const html = await res.text();
const live = [];
const seen = new Set();
for (const m of html.matchAll(
  /id:"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})",category_id:"(30000000-[0-9a-f-]+)",name_fr:"([^"]+)"/g,
)) {
  if (seen.has(m[1])) continue;
  seen.add(m[1]);
  live.push({ id: m[1], name: m[3], n: norm(m[3]) });
}

const sql = ["-- Auto-generated from dar_idtnaine_menu_brouillon.csv", "begin;"];
let matched = 0;
const unmatchedCsv = [];
const usedLive = new Set();

// Pass 1: exact normalized match
const remainingRows = [];
for (const r of rows) {
  const rn = norm(r.name);
  const hit = live.find((l) => !usedLive.has(l.id) && l.n === rn);
  if (hit) {
    usedLive.add(hit.id);
    matched++;
    sql.push(`update public.items set image_url = '${r.url}' where id = '${hit.id}'; -- ${hit.name} <= ${r.name}`);
  } else {
    remainingRows.push(r);
  }
}

// Pass 2: high-confidence token overlap match for slight naming variations
for (const r of remainingRows) {
  const rt = new Set(norm(r.name).split(" ").filter((w) => w.length > 2));
  let best = null;
  let bestScore = 0;
  for (const l of live) {
    if (usedLive.has(l.id)) continue;
    const lt = norm(l.name).split(" ").filter((w) => w.length > 2);
    if (!lt.length || !rt.size) continue;
    const overlap = lt.filter((w) => rt.has(w)).length;
    const score = overlap / Math.max(lt.length, rt.size);
    if (score > bestScore) {
      bestScore = score;
      best = l;
    }
  }
  if (best && bestScore >= 0.5) {
    usedLive.add(best.id);
    matched++;
    sql.push(`-- fuzzy (${Math.round(bestScore * 100)}%) ${best.name} <= ${r.name}`);
    sql.push(`update public.items set image_url = '${r.url}' where id = '${best.id}';`);
  } else {
    unmatchedCsv.push(r.name);
  }
}

sql.push("commit;");
const outPath = path.join(process.cwd(), "docs", "update-menu-images.sql");
fs.writeFileSync(outPath, sql.join("\n") + "\n", "utf8");

console.log(`CSV rows with images: ${rows.length}`);
console.log(`Live items: ${live.length}`);
console.log(`Matched total: ${matched}`);
console.log(`Unmatched CSV (${unmatchedCsv.length}):`, unmatchedCsv.slice(0, 15));
const unmatchedLive = live.filter((l) => !usedLive.has(l.id)).map((l) => l.name);
console.log(`Unmatched live (${unmatchedLive.length}):`, unmatchedLive.slice(0, 15));
console.log("Saved SQL to:", outPath);
