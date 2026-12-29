import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { PiArrowLeft, PiEnvelope, PiLock, PiPhone, PiUser } from "react-icons/pi";
import { ClientLayout } from "@/components/ClientLayout";
import { Button, Field, Alert, Card, Spinner } from "@/components/ui";
import { GoogleButton } from "@/components/GoogleButton";
import { useI18n } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { fetchLoginDestination } from "@/lib/login-destination";
import { normalizeMoroccanPhone } from "@/lib/phone";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/auth")({ head: () => pageHead("Connexion"), component: Auth });
function Auth() {
  const { t, lang } = useI18n(); const { user, profile, refresh, loading } = useAuth(); const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const complete = !!user && !profile?.phone;
  // Also handles returning from Google or opening login with an existing session.
  useEffect(() => {
    if (!user) return;
    let active = true;
    void fetchLoginDestination(user.id).then((to) => {
      if (active) void navigate({ to, search: {}, replace: true });
    }).catch(() => { if (active) setError(t.errors.generic); });
    return () => { active = false; };
  }, [user?.id, navigate, t.errors.generic]);
  async function openAccountPanel(userId: string) {
    const to = await fetchLoginDestination(userId);
    await navigate({ to, search: {}, replace: true });
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return; setError(""); setMessage("");
    const normalized = normalizeMoroccanPhone(phone);
    if ((mode === "signup" || complete) && name.trim().length < 2) { setError(t.errors.nameRequired); return; }
    if ((mode === "signup" || complete) && !normalized) { setError(t.errors.INVALID_PHONE); return; }
    if (!complete && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError(t.errors.invalidEmail); return; }
    if (!complete && mode !== "reset" && password.length < 8) { setError(t.errors.weakPassword); return; }
    setBusy(true);
    try {
      if (complete && user) {
        const { error: err } = await supabase.from("profiles").update({ full_name: name.trim(), phone: normalized, preferred_language: lang }).eq("id", user.id);
        if (err) throw err; await refresh(); await openAccountPanel(user.id);
      } else if (mode === "reset") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
        if (err) throw err; setMessage(t.auth.resetSent);
      } else if (mode === "signup") {
        const { error: err } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}/auth`, data: { full_name: name.trim(), phone: normalized, language: lang } } });
        if (err) throw err; setMessage(t.auth.checkEmail);
      } else {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err; await openAccountPanel(data.user.id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? "");
      setError(msg.includes("Invalid login") ? t.errors.invalidCredentials : msg.includes("Email not confirmed") ? t.errors.emailNotConfirmed : msg.includes("already registered") ? t.errors.alreadyRegistered : t.errors.generic);
    } finally { setBusy(false); }
  }
  async function google() {
    setBusy(true); setError("");
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth` },
      });
      if (err) setError(t.errors.googleFailed);
    } catch { setError(t.errors.googleFailed); } finally { setBusy(false); }
  }
  return <ClientLayout><main className="mx-auto max-w-md px-5 py-10 md:py-16"><Link to="/" className="mb-7 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground"><PiArrowLeft className="rtl:rotate-180" />{t.common.back}</Link><h1 className="text-3xl font-medium">{complete ? t.auth.completeTitle : t.auth.title}</h1><p className="mb-7 mt-3 text-sm leading-6 text-muted-foreground">{complete ? t.auth.completeBody : t.auth.subtitle}</p>{loading ? <Spinner label={t.common.loading} /> : user && !complete ? <Card><p className="mb-5 text-sm">{t.auth.signedInAs} {user.email}</p><Link to="/account" className="text-primary">{t.account.title}</Link></Card> : <Card>{!complete && <div className="mb-6 flex rounded-full bg-muted p-1">{(["signin", "signup"] as const).map((m) => <button key={m} type="button" onClick={() => { setMode(m); setError(""); setMessage(""); }} className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${mode === m ? "bg-surface shadow-soft" : "text-muted-foreground"}`}>{m === "signin" ? t.auth.signInTab : t.auth.signUpTab}</button>)}</div>}<form onSubmit={(e) => void submit(e)} className="space-y-5">{(mode === "signup" || complete) && <><Field label={t.auth.fullName} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} icon={<PiUser />} required /><Field label={t.auth.phone} type="tel" dir="ltr" autoComplete="tel" hint={t.auth.phoneHint} value={phone} onChange={(e) => setPhone(e.target.value)} icon={<PiPhone />} required /></>}{!complete && <Field label={t.auth.email} type="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} icon={<PiEnvelope />} required />}{!complete && mode !== "reset" && <Field label={t.auth.password} type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} hint={t.auth.passwordHint} value={password} onChange={(e) => setPassword(e.target.value)} icon={<PiLock />} required />}{error && <Alert tone="error">{error}</Alert>}{message && <Alert tone="success">{message}</Alert>}<Button block type="submit" loading={busy}>{complete ? t.auth.completeSubmit : mode === "reset" ? t.auth.sendReset : mode === "signup" ? t.auth.submitSignUp : t.auth.submitSignIn}</Button></form>{!complete && <>{mode === "signin" && <button className="my-3 min-h-11 w-full text-sm text-primary" onClick={() => { setMode("reset"); setMessage(""); setError(""); }}>{t.auth.forgot}</button>}<div className="my-5 flex items-center gap-4 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />{t.auth.or}<span className="h-px flex-1 bg-border" /></div><GoogleButton label={t.auth.google} onClick={() => void google()} disabled={busy} /></>}</Card>}</main></ClientLayout>;
}
