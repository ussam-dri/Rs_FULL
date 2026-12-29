import { PiGlobe } from "react-icons/pi";
import { LANGS, isLang, useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

export function LanguageSwitch({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const { lang, setLang, t } = useI18n();
  return (
    <label
      className={cn(
        "relative inline-flex shrink-0 min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold",
        tone === "dark" ? "bg-secondary-soft text-secondary-foreground" : "bg-muted text-foreground",
      )}
    >
      <PiGlobe className="h-5 w-5" aria-hidden="true" />
      <span className="sr-only">{t.common.language}</span>
      <select
        value={lang}
        onChange={(e) => {
          if (isLang(e.target.value)) setLang(e.target.value);
        }}
        className="w-10 cursor-pointer appearance-none bg-transparent pe-1 text-transparent uppercase focus:outline-hidden lg:w-auto lg:text-inherit"
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code} className="text-foreground">
            {l.code.toUpperCase()} · {l.label}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="pointer-events-none absolute end-3 w-10 uppercase lg:hidden">{lang}</span>
    </label>
  );
}
