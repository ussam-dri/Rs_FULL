import fs from "node:fs";
import path from "node:path";

const wranglerPath = path.join(process.cwd(), ".output", "server", "wrangler.json");
if (!fs.existsSync(wranglerPath)) {
  console.log("[patch-wrangler] No .output/server/wrangler.json found, skipping.");
  process.exit(0);
}

const config = JSON.parse(fs.readFileSync(wranglerPath, "utf8"));
config.name = "rs-full";
config.vars = {
  ...config.vars,
  PUBLIC_SITE_URL: "https://resto.oussama-driouich.link",
  SUPABASE_PUBLISHABLE_KEY:
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN1YnNqenVubW55YnNsZHFxanRlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1Njk4MTUsImV4cCI6MjExNDE0NTgxNX0.UdVUcuenUwxKw36CaRZrc-J3XgdEujohwTgrUunFIdM",
  SUPABASE_URL: "https://subsjzunmnybsldqqjte.supabase.co",
};

fs.writeFileSync(wranglerPath, JSON.stringify(config, null, 2) + "\n", "utf8");
console.log("[patch-wrangler] Updated .output/server/wrangler.json (name: rs-full, vars synced).");
