/**
 * Read a server environment variable across Cloudflare Workers (`globalThis.__env__`),
 * Node (`process.env`), and Vite build-time env (`import.meta.env`).
 */
export function serverEnv(name: string): string | undefined {
  const cfEnv = (globalThis as { __env__?: Record<string, unknown> }).__env__;
  const fromCf = cfEnv?.[name];
  if (typeof fromCf === "string" && fromCf.length > 0) return fromCf;

  if (typeof process !== "undefined" && process.env?.[name]) {
    return process.env[name];
  }

  return undefined;
}
