import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { PiBell, PiX } from "react-icons/pi";
import { Button } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useI18n } from "@/i18n";
import { enablePush, pushStatus } from "@/lib/push";
import { getPushPublicKey, savePushSubscription } from "@/lib/push.functions";

const DISMISSED_KEY = "dar-push-dismissed";
const REFRESHED_KEY = "dar-push-refreshed";

/** Invites visitors to turn notifications on; a device that already agreed is quietly kept subscribed. */
export function PushPrompt() {
  const { t } = useI18n();
  const toast = useToast();
  const getKey = useServerFn(getPushPublicKey);
  const save = useServerFn(savePushSubscription);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const status = pushStatus();
    if (status === "granted") {
      try {
        if (window.sessionStorage.getItem(REFRESHED_KEY)) return;
        window.sessionStorage.setItem(REFRESHED_KEY, "1");
      } catch { /* storage blocked: refresh on every visit */ }
      void enablePush(() => getKey(), (sub) => save({ data: sub }));
      return;
    }
    let dismissed = false;
    try { dismissed = window.localStorage.getItem(DISMISSED_KEY) === "1"; } catch { /* storage blocked */ }
    setVisible(!dismissed && (status === "default" || status === "framed"));
  }, [getKey, save]);

  function dismiss() {
    try { window.localStorage.setItem(DISMISSED_KEY, "1"); } catch { /* storage blocked */ }
    setVisible(false);
  }
  async function enable() {
    setBusy(true); setMessage("");
    const result = await enablePush(() => getKey(), (sub) => save({ data: sub }));
    setBusy(false);
    if (result === "registered") { toast("success", t.push.enabled); setVisible(false); return; }
    setMessage(result === "framed" ? t.push.framed : result === "denied" ? t.push.denied : result === "unsupported" ? t.push.unsupported : t.push.failed);
  }
  if (!visible) return null;
  return (
    <aside aria-label={t.push.title} className="border-b bg-surface">
      <div className="mx-auto grid w-full min-w-0 max-w-6xl grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-5 py-4 md:px-8">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-primary"><PiBell size={22} aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className="font-semibold">{t.push.title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t.push.body}</p>
          {message && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{message}</p>}
          <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" loading={busy} onClick={() => void enable()}>{t.push.enable}</Button><Button size="sm" variant="ghost" onClick={dismiss}>{t.push.later}</Button></div>
        </div>
        <button type="button" onClick={dismiss} aria-label={t.common.close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-muted"><PiX aria-hidden="true" /></button>
      </div>
    </aside>
  );
}
