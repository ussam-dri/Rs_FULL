import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Load .env into a plain object simulating Cloudflare Worker runtime bindings (`env`)
// WITHOUT touching process.env beforehand — this catches Cloudflare-specific env bugs!
function loadDotEnv(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key) env[key] = val;
  }
  return env;
}

const root = process.cwd();
const workerPath = path.join(root, ".output", "server", "index.mjs");
if (!fs.existsSync(workerPath)) {
  console.error("Worker bundle not found. Run `npm run build` first.");
  process.exit(1);
}

const cfEnv = loadDotEnv(path.join(root, ".env"));
console.log("Loaded .env keys:", Object.keys(cfEnv).join(", ") || "(none)");

// Clear Supabase keys from process.env to faithfully simulate Cloudflare Workers
for (const k of Object.keys(cfEnv)) {
  delete process.env[k];
}

const mod = await import(pathToFileURL(workerPath).href);
const worker = mod.default;

const req = new Request("http://localhost:8787/", {
  headers: { accept: "text/html" },
});
const ctx = {
  waitUntil() {},
  passThroughOnException() {},
};

const res = await worker.fetch(req, cfEnv, ctx);
const body = await res.text();

console.log(`HTTP Status: ${res.status}`);
console.log(`Content-Type: ${res.headers.get("content-type")}`);
console.log(`Body length: ${body.length} bytes`);

if (res.status >= 400 || body.includes("supabaseUrl is required") || body.includes("is missing in Worker env")) {
  const errIdx = body.indexOf('s:"error"');
  console.error("FAIL:", errIdx >= 0 ? body.slice(Math.max(0, errIdx - 60), errIdx + 300) : body.slice(-500));
  process.exit(1);
}

console.log("PASS: Cloudflare Worker SSR rendered successfully with env bindings.");
