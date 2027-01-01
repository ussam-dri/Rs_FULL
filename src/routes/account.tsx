import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { PiBell, PiBellRinging, PiUserCircle } from "react-icons/pi";
import { ClientLayout } from "@/components/ClientLayout";
import { Button, Card, Field, Alert, EmptyState, Spinner } from "@/components/ui";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useToast } from "@/components/Toast";
import { useI18n } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { enablePush, pushStatus, type PushStatus } from "@/lib/push";
import { getPushPublicKey, savePushSubscription } from "@/lib/push.functions";
import { supabase } from "@/integrations/supabase/client";
import { normalizeMoroccanPhone } from "@/lib/phone";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/account")({ head: () => pageHead("Mon compte"), component: Account });
function Account() {
  const { t, lang } = useI18n(); const { user, profile, refresh, signOut, loading, hasRole } = useAuth(); const navigate = useNavigate(); const qc = useQueryClient(); const toast = useToast();
  const getKey = useServerFn(getPushPublicKey); const saveSub = useServerFn(savePushSubscription);
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [success, setSuccess] = useState("");
  const [notifStatus, setNotifStatus] = useState<PushStatus>("default"); const [notifBusy, setNotifBusy] = useState(false); const [notifError, setNotifError] = useState("");
  useEffect(() => { setName(profile?.full_name ?? ""); setPhone(profile?.phone ?? ""); }, [profile]);
  useEffect(() => { setNotifStatus(pushStatus()); }, []);
  async function activateNotifications() {
    setNotifBusy(true); setNotifError("");
    const result = await enablePush(() => getKey(), (sub) => saveSub({ data: sub }));
    setNotifBusy(false);
    setNotifStatus(pushStatus());
    if (result === "registered") {
      try { window.localStorage.removeItem("dar-push-dismissed"); } catch { /* storage blocked */ }
      toast("success", t.push.enabled);
      return;
    }
    setNotifError(result === "framed" ? t.push.framed : result === "denied" ? t.push.denied : result === "unsupported" ? t.push.unsupported : t.push.failed);
  }
  async function save(e: FormEvent) {
    e.preventDefault(); if (!user || busy) return; setError(""); setSuccess(""); const normalized = normalizeMoroccanPhone(phone);
    if (!normalized) { setError(t.errors.INVALID_PHONE); return; } if (name.trim().length < 2) { setError(t.errors.nameRequired); return; }
    setBusy(true); const { error: err } = await supabase.from("profiles").update({ full_name: name.trim(), phone: normalized, preferred_language: lang }).eq("id", user.id);
    if (err) setError(t.errors.generic); else { await refresh(); setSuccess(t.account.saved); } setBusy(false);
  }
  return <ClientLayout><main className="mx-auto max-w-lg px-5 py-10"><h1 className="mb-7 text-3xl">{t.account.title}</h1>{loading ? <Spinner label={t.common.loading} /> : !user ? <EmptyState icon={<PiUserCircle />} title={t.account.guestTitle} body={t.account.guestBody} action={<Link to="/auth" className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">{t.common.signIn}</Link>} /> : <><Card><h2 className="mb-5 text-xl">{t.account.profile}</h2><form onSubmit={(e) => void save(e)} className="space-y-5"><Field label={t.auth.fullName} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /><Field label={t.auth.phone} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" dir="ltr" autoComplete="tel" hint={t.auth.phoneHint} required />{error && <Alert tone="error">{error}</Alert>}{success && <Alert tone="success">{success}</Alert>}<Button block loading={busy} type="submit">{t.common.save}</Button></form></Card><Card className="mt-5 space-y-3"><div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary">{notifStatus === "granted" ? <PiBellRinging size={20} aria-hidden="true" /> : <PiBell size={20} aria-hidden="true" />}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{t.push.title}</p><p className="mt-0.5 text-xs text-muted-foreground">{notifStatus === "granted" ? t.push.enabled : t.push.body}</p></div></div>{notifError && <Alert tone="error">{notifError}</Alert>}<Button block variant={notifStatus === "granted" ? "outline" : "primary"} loading={notifBusy} onClick={() => void activateNotifications()}>{notifStatus === "granted" ? t.push.enabled : t.push.enable}</Button></Card><Card className="mt-5 flex items-center justify-between"><span className="text-sm font-semibold">{t.common.language}</span><LanguageSwitch tone="light" /></Card>{hasRole("admin") && <Link to="/ow/dashboard" className="mt-5 block text-primary">{t.admin.title}</Link>}{hasRole("driver") && <Link to="/ow/delvery" className="mt-5 block text-primary">{t.driver.title}</Link>}<Button variant="outline" block className="mt-7" onClick={() => { void (async () => { await qc.cancelQueries(); qc.clear(); await signOut(); await navigate({ to: "/auth", replace: true }); })(); }}>{t.common.signOut}</Button></>}</main></ClientLayout>;
}
