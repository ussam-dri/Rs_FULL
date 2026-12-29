import { useEffect, useState } from "react";
import { PiDeviceMobile, PiDotsThreeVertical, PiExport, PiPlusSquare, PiX, PiBell } from "react-icons/pi";
import { Button } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useI18n } from "@/i18n";
import { installPlatform, isInstalled, rememberDismissed, wasDismissed, type InstallPlatform } from "@/lib/install";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Invites phone visitors to add the site to their home screen; on iPhone that is also what makes notifications possible. */
export function InstallPrompt() {
  const { t } = useI18n();
  const toast = useToast();
  const [platform, setPlatform] = useState<InstallPlatform | null>(null);
  const [ready, setReady] = useState<InstallEvent | null>(null);

  useEffect(() => {
    let framed = true;
    try { framed = window.top !== window.self; } catch { /* a cross-origin parent means framed */ }
    if (framed || isInstalled() || wasDismissed()) return;
    setPlatform(installPlatform(navigator.userAgent, navigator.maxTouchPoints));
    const onReady = (e: Event) => { e.preventDefault(); setReady(e as InstallEvent); };
    const onInstalled = () => { setPlatform(null); toast("success", t.install.installed); };
    window.addEventListener("beforeinstallprompt", onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onReady); window.removeEventListener("appinstalled", onInstalled); };
  }, [toast, t.install.installed]);

  function dismiss() { rememberDismissed(); setPlatform(null); }
  async function install() {
    if (!ready) return;
    await ready.prompt();
    const choice = await ready.userChoice;
    setReady(null);
    if (choice.outcome === "accepted") setPlatform(null); else dismiss();
  }
  if (!platform) return null;
  const steps = platform === "ios"
    ? [{ Icon: PiExport, text: t.install.iosStep1 }, { Icon: PiPlusSquare, text: t.install.iosStep2 }, { Icon: PiBell, text: t.install.iosStep3 }]
    : ready ? [] : [{ Icon: PiDotsThreeVertical, text: t.install.androidStep1 }, { Icon: PiDeviceMobile, text: t.install.androidStep2 }];
  return (
    <aside role="dialog" aria-label={t.install.title} className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md overflow-hidden rounded-3xl bg-secondary text-secondary-foreground shadow-lift ring-1 ring-secondary-foreground/10 lg:bottom-6">
      <div className="h-1 w-full bg-primary" aria-hidden="true" />
      <div className="p-4">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
          <img src="/icon-192.png" alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-2xl ring-1 ring-secondary-foreground/20" />
          <div className="min-w-0">
            <p className="font-display text-lg leading-tight">{t.install.title}</p>
            <p className="mt-1 text-sm leading-5 text-secondary-foreground/75">{t.install.body}</p>
          </div>
          <button type="button" onClick={dismiss} aria-label={t.common.close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary-foreground/10"><PiX aria-hidden="true" /></button>
        </div>
        {platform === "ios" && <p className="mt-3 text-sm font-semibold text-accent">{t.install.iosIntro}</p>}
        {steps.length > 0 && <ol className="mt-3 space-y-2">{steps.map(({ Icon, text }, i) => (
          <li key={text} className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2.5 rounded-2xl bg-secondary-foreground/8 px-3 py-2.5 text-sm">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
            <Icon size={20} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0">{text}</span>
          </li>
        ))}</ol>}
        <div className="mt-4 flex flex-wrap gap-2">
          {ready && <Button size="sm" onClick={() => void install()}>{t.install.install}</Button>}
          <button type="button" onClick={dismiss} className="min-h-11 rounded-full px-4 text-sm font-semibold text-secondary-foreground/80 hover:bg-secondary-foreground/10">{t.install.later}</button>
        </div>
      </div>
    </aside>
  );
}
