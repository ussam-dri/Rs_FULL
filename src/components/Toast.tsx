import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { PiCheckCircle, PiWarningCircle, PiX } from "react-icons/pi";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

type Toast = { id: number; tone: "success" | "error"; message: string };
const ToastContext = createContext<((tone: Toast["tone"], message: string) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t: translations } = useI18n();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const remove = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (tone: Toast["tone"], message: string) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-2), { id, tone, message }]);
      window.setTimeout(() => remove(id), 4500);
    },
    [remove],
  );
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground shadow-lift",
            )}
          >
            {t.tone === "success" ? (
              <PiCheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            ) : (
              <PiWarningCircle className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            )}
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => remove(t.id)}
              className="-m-2 flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary-soft"
              aria-label={translations.common.close}
            >
              <PiX aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
