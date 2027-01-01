import fs from "node:fs";
import path from "node:path";

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQ = !inQ; continue; }
    if (ch === "," && !inQ) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

const norm = (s) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

const csvLabels = {};
const csvPath = "c:\\Users\\oussama\\Downloads\\dar_idtnaine_menu_brouillon.csv";
if (fs.existsSync(csvPath)) {
  const csv = fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "");
  for (const line of csv.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const [id, label] = parseCsvLine(line);
    if (id && label) csvLabels[id.trim()] = label.trim();
  }
}

const flatDir = path.join(process.cwd(), "scripts", "menu-images-flat");
fs.mkdirSync(flatDir, { recursive: true });

const menuDir = path.join(process.cwd(), "src", "assets", "menu");
const images = fs
  .readdirSync(menuDir)
  .filter((f) => f.endsWith(".asset.json"))
  .sort()
  .map((f) => {
    const meta = JSON.parse(fs.readFileSync(path.join(menuDir, f), "utf8"));
    const srcFile = path.join(process.cwd(), "public", meta.url.replace(/^\/+/, ""));
    const destFile = path.join(flatDir, meta.original_filename);
    if (fs.existsSync(srcFile)) fs.copyFileSync(srcFile, destFile);
    const uuid = path.basename(meta.original_filename, ".webp");
    return { url: meta.url, file: meta.original_filename, label: csvLabels[uuid] || "" };
  });

const res = await fetch("https://resto.oussama-driouich.link/");
const html = await res.text();

const catMap = {};
for (const m of html.matchAll(/id:"(30000000-[0-9a-f-]+)",name_fr:"([^"]+)"/g)) {
  catMap[m[1]] = m[2];
}

const items = [];
const seen = new Set();
for (const m of html.matchAll(
  /id:"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})",category_id:"(30000000-[0-9a-f-]+)",name_fr:"([^"]+)"/g,
)) {
  if (seen.has(m[1])) continue;
  seen.add(m[1]);
  items.push({ id: m[1], cat: catMap[m[2]] || "Autres", name: m[3] });
}
items.sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));

const prefill = {};
const usedLive = new Set();
const exactSql = ["-- 100% exact matches from dar_idtnaine_menu_brouillon.csv", "begin;"];
for (const img of images) {
  if (!img.label) continue;
  const rn = norm(img.label);
  const hit = items.find((l) => !usedLive.has(l.id) && norm(l.name) === rn);
  if (hit) {
    usedLive.add(hit.id);
    prefill[img.url] = hit.id;
    exactSql.push(`update public.items set image_url = '${img.url}' where id = '${hit.id}'; -- ${hit.name}`);
  }
}
exactSql.push("commit;");
fs.writeFileSync(path.join(process.cwd(), "docs", "update-menu-images.sql"), exactSql.join("\n") + "\n", "utf8");
console.log(`Images: ${images.length}, Live items: ${items.length}, Exact prefilled: ${Object.keys(prefill).length}`);

const htmlOut = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Menu Image Matcher — Dar Idtnaine</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f6f4f0; color: #1f1a17; }
  header { position: sticky; top: 0; z-index: 10; background: #1f1a17; color: #fff; padding: 14px 20px; display: flex; flex-wrap: wrap; align-items: center; gap: 12px; justify-content: space-between; box-shadow: 0 2px 10px rgba(0,0,0,.15); }
  header h1 { margin: 0; font-size: 16px; }
  .stats { font-size: 13px; color: #d6cfc7; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  button { border: 0; border-radius: 999px; padding: 9px 16px; font-weight: 600; font-size: 13px; cursor: pointer; }
  .primary { background: #c2410c; color: #fff; }
  .primary:hover { background: #9a3412; }
  .secondary { background: #3b332d; color: #fff; }
  main { max-width: 1280px; margin: 0 auto; padding: 20px; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
  .card { background: #fff; border: 2px solid #e5dfd7; border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; }
  .card.assigned { border-color: #16a34a; }
  .card img { width: 100%; aspect-ratio: 1/1; object-fit: cover; background: #eee; display: block; cursor: zoom-in; }
  .card .body { padding: 10px; display: flex; flex-direction: column; gap: 6px; }
  .card select { width: 100%; padding: 8px; border-radius: 8px; border: 1px solid #d6cfc7; font-size: 12px; }
  .card .meta { font-size: 10px; color: #78716c; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  dialog { border: 0; border-radius: 14px; max-width: 90vw; max-height: 90vh; padding: 12px; background: #1f1a17; }
  dialog img { max-width: 85vw; max-height: 82vh; display: block; border-radius: 10px; }
  dialog::backdrop { background: rgba(0,0,0,.7); }
  #sqlModal textarea { width: min(820px, 85vw); height: 50vh; font-family: monospace; font-size: 12px; padding: 10px; border-radius: 8px; }
</style>
</head>
<body>
<header>
  <div>
    <h1>Dar Idtnaine — Menu Image Matcher</h1>
    <div class="stats" id="stats"></div>
  </div>
  <div class="actions">
    <button class="secondary" id="resetBtn">Reset</button>
    <button class="primary" id="sqlBtn">View / Copy SQL</button>
  </div>
</header>
<main id="grid"></main>
<dialog id="imgModal" onclick="this.close()"><img id="zoomImg" src="" /></dialog>
<dialog id="sqlModal">
  <div style="display:flex;justify-content:space-between;align-items:center;color:#fff;margin-bottom:8px;">
    <strong>Paste this in Supabase → SQL Editor → Run</strong>
    <div style="display:flex;gap:8px;">
      <button class="primary" id="copySql">Copy SQL</button>
      <button class="secondary" onclick="document.getElementById('sqlModal').close()">Close</button>
    </div>
  </div>
  <textarea id="sqlOut" readonly></textarea>
</dialog>
<script>
const IMAGES = ${JSON.stringify(images)};
const ITEMS = ${JSON.stringify(items)};
const PREFILL = ${JSON.stringify(prefill)};
const STORE = 'dar-image-matcher-v2';
let mapping = { ...PREFILL };
try { mapping = { ...PREFILL, ...JSON.parse(localStorage.getItem(STORE) || '{}') }; } catch {}

const byCat = {};
for (const it of ITEMS) { (byCat[it.cat] ||= []).push(it); }

function save() {
  try { localStorage.setItem(STORE, JSON.stringify(mapping)); } catch {}
  updateStats();
}
function updateStats() {
  const assigned = Object.values(mapping).filter(Boolean).length;
  const usedItems = new Set(Object.values(mapping).filter(Boolean)).size;
  document.getElementById('stats').textContent = assigned + ' / ' + IMAGES.length + ' images matched · ' + usedItems + ' / ' + ITEMS.length + ' dishes assigned';
}

function buildOptions(selectedId) {
  let html = '<option value="">— Skip / Unassigned —</option>';
  for (const [cat, list] of Object.entries(byCat)) {
    html += '<optgroup label="' + cat.replace(/"/g, '&quot;') + '">';
    for (const it of list) {
      html += '<option value="' + it.id + '"' + (it.id === selectedId ? ' selected' : '') + '>' + it.name + '</option>';
    }
    html += '</optgroup>';
  }
  return html;
}

const grid = document.getElementById('grid');
for (const img of IMAGES) {
  const card = document.createElement('div');
  card.className = 'card' + (mapping[img.url] ? ' assigned' : '');
  const el = document.createElement('img');
  el.src = './menu-images-flat/' + img.file;
  el.loading = 'lazy';
  el.onclick = () => { document.getElementById('zoomImg').src = el.src; document.getElementById('imgModal').showModal(); };
  const body = document.createElement('div');
  body.className = 'body';
  const sel = document.createElement('select');
  sel.innerHTML = buildOptions(mapping[img.url] || '');
  sel.onchange = () => {
    mapping[img.url] = sel.value;
    card.classList.toggle('assigned', !!sel.value);
    save();
  };
  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.title = img.label || img.file;
  meta.style.fontWeight = img.label ? '600' : '400';
  meta.style.color = img.label ? '#44403c' : '#78716c';
  meta.textContent = img.label || img.file;
  body.append(sel, meta);
  card.append(el, body);
  grid.append(card);
}
updateStats();

document.getElementById('sqlBtn').onclick = () => {
  const lines = [];
  for (const [url, itemId] of Object.entries(mapping)) {
    if (!itemId) continue;
    lines.push("update public.items set image_url = '" + url + "' where id = '" + itemId + "';");
  }
  document.getElementById('sqlOut').value = lines.length ? lines.join('\\n') : '-- No images assigned yet';
  document.getElementById('sqlModal').showModal();
};
document.getElementById('copySql').onclick = async () => {
  const text = document.getElementById('sqlOut').value;
  await navigator.clipboard.writeText(text);
  document.getElementById('copySql').textContent = 'Copied!';
  setTimeout(() => { document.getElementById('copySql').textContent = 'Copy SQL'; }, 1500);
};
document.getElementById('resetBtn').onclick = () => {
  if (!confirm('Clear all saved matches?')) return;
  mapping = {};
  save();
  location.reload();
};
</script>
</body>
</html>`;

const outPath = path.join(process.cwd(), "scripts", "match-menu-images.html");
fs.writeFileSync(outPath, htmlOut, "utf8");
console.log("Generated:", outPath);
