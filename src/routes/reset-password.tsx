import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ClientLayout } from "@/components/ClientLayout";
import { Button, Field, Card, Alert, Spinner } from "@/components/ui";
import { useI18n } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/reset-password")({ head: () => pageHead("Mot de passe"), component: Reset });
function Reset() {
  const { t } = useI18n(); const [valid, setValid] = useState<boolean | null>(null); const [password, setPassword] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [done, setDone] = useState(false);
  useEffect(() => { const isRecovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery"; void supabase.auth.getUser().then(({ data }) => setValid(isRecovery && !!data.user)); }, []);
  async function submit(e: FormEvent) { e.preventDefault(); if (busy || !valid) return; if (password.length < 8) { setError(t.errors.weakPassword); return; } setBusy(true); const { error: err } = await supabase.auth.updateUser({ password }); if (err) setError(t.errors.generic); else setDone(true); setBusy(false); }
  return <ClientLayout><main className="mx-auto max-w-md px-5 py-12"><h1 className="mb-6 text-3xl">{t.auth.newPassword}</h1><Card>{valid === null ? <Spinner label={t.common.loading} /> : !valid ? <><Alert tone="error">{t.auth.invalidLink}</Alert><Link to="/auth" className="mt-5 block text-primary">{t.common.signIn}</Link></> : done ? <Alert tone="success">{t.auth.passwordUpdated}</Alert> : <form onSubmit={(e) => void submit(e)} className="space-y-5"><Field label={t.auth.newPassword} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />{error && <Alert tone="error">{error}</Alert>}<Button block loading={busy}>{t.auth.setPassword}</Button></form>}</Card></main></ClientLayout>;
}
