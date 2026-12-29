import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { PiUserCircle } from "react-icons/pi";
import { ClientLayout } from "@/components/ClientLayout";
import { Button, Card, Field, Alert, EmptyState, Spinner } from "@/components/ui";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useI18n } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { normalizeMoroccanPhone } from "@/lib/phone";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/account")({ head: () => pageHead("Mon compte"), component: Account });
function Account() {
  const { t, lang } = useI18n(); const { user, profile, refresh, signOut, loading, hasRole } = useAuth(); const navigate = useNavigate(); const qc = useQueryClient();
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [success, setSuccess] = useState("");
  useEffect(() => { setName(profile?.full_name ?? ""); setPhone(profile?.phone ?? ""); }, [profile]);
  async function save(e: FormEvent) {
    e.preventDefault(); if (!user || busy) return; setError(""); setSuccess(""); const normalized = normalizeMoroccanPhone(phone);
    if (!normalized) { setError(t.errors.INVALID_PHONE); return; } if (name.trim().length < 2) { setError(t.errors.nameRequired); return; }
    setBusy(true); const { error: err } = await supabase.from("profiles").update({ full_name: name.trim(), phone: normalized, preferred_language: lang }).eq("id", user.id);
    if (err) setError(t.errors.generic); else { await refresh(); setSuccess(t.account.saved); } setBusy(false);
  }
  return <ClientLayout><main className="mx-auto max-w-lg px-5 py-10"><h1 className="mb-7 text-3xl">{t.account.title}</h1>{loading ? <Spinner label={t.common.loading} /> : !user ? <EmptyState icon={<PiUserCircle />} title={t.account.guestTitle} body={t.account.guestBody} action={<Link to="/auth" className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">{t.common.signIn}</Link>} /> : <><Card><h2 className="mb-5 text-xl">{t.account.profile}</h2><form onSubmit={(e) => void save(e)} className="space-y-5"><Field label={t.auth.fullName} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /><Field label={t.auth.phone} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" dir="ltr" autoComplete="tel" hint={t.auth.phoneHint} required />{error && <Alert tone="error">{error}</Alert>}{success && <Alert tone="success">{success}</Alert>}<Button block loading={busy} type="submit">{t.common.save}</Button></form></Card><Card className="mt-5 flex items-center justify-between"><span className="text-sm font-semibold">{t.common.language}</span><LanguageSwitch tone="light" /></Card>{hasRole("admin") && <Link to="/ow/dashboard" className="mt-5 block text-primary">{t.admin.title}</Link>}{hasRole("driver") && <Link to="/ow/delvery" className="mt-5 block text-primary">{t.driver.title}</Link>}<Button variant="outline" block className="mt-7" onClick={() => { void (async () => { await qc.cancelQueries(); qc.clear(); await signOut(); await navigate({ to: "/auth", replace: true }); })(); }}>{t.common.signOut}</Button></>}</main></ClientLayout>;
}
