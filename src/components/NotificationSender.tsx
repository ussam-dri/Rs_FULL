import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Alert, Button, Card, Field, Spinner } from "@/components/ui";
import { useI18n } from "@/i18n";
import { getBroadcastOverview, sendBroadcast } from "@/lib/push.functions";
import { broadcastSchema, type Broadcast } from "@/lib/push-schema";

export function NotificationSender() {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const load = useServerFn(getBroadcastOverview);
  const send = useServerFn(sendBroadcast);
  const overview = useQuery({ queryKey: ["broadcasts"], queryFn: () => load() });
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [url, setUrl] = useState<Broadcast["url"]>("/");
  const [sending, setSending] = useState(false); const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const when = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" });
  const fill = (text: string, n: number) => text.replace("{n}", String(n));

  async function submit(e: FormEvent) {
    e.preventDefault(); setResult(null);
    const parsed = broadcastSchema.safeParse({ title, body, url });
    if (!parsed.success) { setResult({ tone: "error", text: t.push.invalid }); return; }
    if (!confirming) { setConfirming(true); return; }
    setSending(true);
    try {
      const out = await send({ data: parsed.data });
      setResult({ tone: "success", text: out.failed > 0 ? `${fill(t.push.sentTo, out.sent)} ${fill(t.push.notReached, out.failed)}` : fill(t.push.sentTo, out.sent) });
      setTitle(""); setBody("");
    } catch { setResult({ tone: "error", text: t.errors.generic }); }
    setSending(false); setConfirming(false);
    await qc.invalidateQueries({ queryKey: ["broadcasts"] });
  }

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="min-w-0" aria-labelledby="notify-title">
        <h1 id="notify-title" className="mb-5 text-3xl">{t.push.tab}</h1>
        <Card>
          <p className="mb-4 text-sm text-muted-foreground">{overview.data ? fill(t.push.subscribers, overview.data.subscribers) : t.common.loading}</p>
          <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
            <Field label={t.offer.title} value={title} onChange={(e) => { setTitle(e.target.value); setConfirming(false); }} maxLength={60} required />
            <label className="block text-sm font-semibold">{t.push.message}<textarea className="mt-1.5 min-h-24 w-full rounded-2xl border bg-surface px-4 py-3 text-[15px] font-normal" value={body} onChange={(e) => { setBody(e.target.value); setConfirming(false); }} maxLength={180} required /></label>
            <label className="block text-sm font-semibold">{t.push.opens}
              <select className="mt-1.5 min-h-12 w-full rounded-2xl border bg-surface px-4 text-[15px] font-normal" value={url} onChange={(e) => setUrl(e.target.value === "/offers" ? "/offers" : "/")}><option value="/">{t.home.menu}</option><option value="/offers">{t.nav.offers}</option></select>
            </label>
            {confirming && <Alert tone="info">{t.push.confirm}</Alert>}
            {result && <Alert tone={result.tone}>{result.text}</Alert>}
            <Button block type="submit" loading={sending}>{confirming ? t.push.confirmSend : t.push.send}</Button>
          </form>
        </Card>
      </section>
      <section className="min-w-0" aria-labelledby="notify-history">
        <h2 id="notify-history" className="mb-5 text-xl">{t.push.history}</h2>
        {overview.isPending ? <Spinner label={t.common.loading} /> : overview.isError ? <Alert tone="error">{t.common.errorBody}</Alert>
          : overview.data.history.length === 0 ? <Card><p className="text-sm text-muted-foreground">{t.push.noHistory}</p></Card>
          : <ul className="space-y-3">{overview.data.history.map((n) => <li key={n.id}><Card><p className="break-words font-semibold">{n.title}</p><p className="mt-1 break-words text-sm text-muted-foreground">{n.body}</p><p className="mt-2 text-xs text-muted-foreground">{when.format(new Date(n.created_at))} · {fill(t.push.sentTo, n.sent_count)}</p></Card></li>)}</ul>}
      </section>
    </div>
  );
}
