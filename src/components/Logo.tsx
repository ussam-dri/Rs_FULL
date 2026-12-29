import { cn } from "@/lib/utils";

/** Arch mark inspired by the arch on the Dar Idtnaine shop sign. */
export function ArchMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("h-8 w-8", className)} fill="none">
      <path
        d="M8 45V24C8 16.5 13.5 12.5 18 10.5C20.5 9.4 22.6 6.8 24 3C25.4 6.8 27.5 9.4 30 10.5C34.5 12.5 40 16.5 40 24V45"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M15 45V27C15 21.5 19 18 24 15.5C29 18 33 21.5 33 27V45"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

export function Logo({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 max-w-full items-center gap-2", className)}>
      <ArchMark className="h-9 w-9 shrink-0 text-primary" />
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={cn(
            "font-display truncate text-sm font-semibold tracking-[0.06em] sm:text-lg sm:tracking-[0.12em] uppercase",
            tone === "dark" ? "text-secondary-foreground" : "text-foreground",
          )}
          style={{ fontFamily: "var(--font-display)" }}
        >
          Dar Idtnaine
        </span>
        <span
          className={cn(
            "mt-1 truncate text-[11px] tracking-[0.2em] uppercase",
            tone === "dark" ? "text-secondary-foreground/70" : "text-muted-foreground",
          )}
        >
          Café &amp; Restaurant
        </span>
      </span>
    </span>
  );
}
