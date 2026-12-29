import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Card, Field, Spinner } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useI18n, pick } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { OfferPicture, OfferPill } from "@/components/OfferPicture";
import { offerImagePath } from "@/lib/menu-images";
import { emptyOffer, fetchOffers, isRunning, offerPicture, offerDraft, offerRow, offerSchema, type Offer, type OfferDraft } from "@/lib/offers";
import { menuQuery } from "@/lib/queries";

const selectClass = "mt-1.5 min-h-12 w-full rounded-2xl border bg-surface px-4 text-[15px] font-normal";
const areaClass = "mt-1.5 min-h-20 w-full rounded-2xl border bg-surface px-4 py-3 text-[15px] font-normal";

export function OffersEditor() {
  const { t, lang } = useI18n();
  const qc = useQueryClient(); const toast = useToast();
  const offers = useQuery({ queryKey: ["offers"], queryFn: fetchOffers });
  const menu = useQuery(menuQuery);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<OfferDraft | null>(null);
  const [value, setValue] = useState(""); const [minOrder, setMinOrder] = useState("");
  const [invalid, setInvalid] = useState(false); const [saving, setSaving] = useState(false); const [deleteId, setDeleteId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState(""); const [imageError, setImageError] = useState(false);
  // Managers may read the private pictures directly, including those of offers that are not running.
  const paths = (offers.data ?? []).flatMap((o) => { const path = offerImagePath(o.image_url); return path ? [{ id: o.id, path }] : []; });
  const images = useQuery({
    queryKey: ["offer-images-admin", paths.map((p) => p.path).join(",")], enabled: paths.length > 0, staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("menu-images").createSignedUrls(paths.map((p) => p.path), 3600);
      if (error) throw error;
      const urls = new Map(data.map((f) => [f.path, f.signedUrl]));
      const out: Record<string, string> = {};
      for (const p of paths) { const url = urls.get(p.path); if (url) out[p.id] = url; }
      return out;
    },
  });
  useEffect(() => { if (!file) { setPreview(""); return; } const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }, [file]);
  const dishImage = (itemId: string | null) => (itemId ? menu.data?.items.find((i) => i.id === itemId)?.image_url : null);
  function chooseFile(next: File | null) {
    if (next && (!["image/png", "image/jpeg", "image/webp"].includes(next.type) || next.size > 5 * 1024 * 1024)) { setImageError(true); setFile(null); return; }
    setImageError(false); setFile(next);
  }
  const removeFiles = (values: (string | null)[]) => { const gone = values.flatMap((v) => { const path = offerImagePath(v); return path ? [path] : []; }); return gone.length ? supabase.storage.from("menu-images").remove(gone) : Promise.resolve(); };
  const set = (patch: Partial<OfferDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const number = (v: string) => (v.trim() === "" ? Number.NaN : Number(v.replace(",", ".")));

  function open(offer: Offer | null) {
    const d = offer ? offerDraft(offer) : emptyOffer();
    setEditingId(offer?.id ?? null); setDraft(d); setValue(String(d.value)); setMinOrder(String(d.min_order)); setInvalid(false); setDeleteId(null); setFile(null); setImageError(false);
  }
  async function refresh() { await Promise.all([qc.invalidateQueries({ queryKey: ["offers"] }), qc.invalidateQueries({ queryKey: ["offer-images"] })]); }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const parsed = offerSchema.safeParse({ ...draft, value: draft.scope === "delivery" ? 0 : number(value), min_order: number(minOrder) });
    if (!parsed.success) { setInvalid(true); return; }
    setInvalid(false); setSaving(true);
    const previous = editingId ? offers.data?.find((o) => o.id === editingId)?.image_url ?? null : null;
    let uploaded: string | null = null;
    if (file) {
      const path = `offers/${crypto.randomUUID()}.${file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp"}`;
      const upload = await supabase.storage.from("menu-images").upload(path, file, { contentType: file.type });
      if (upload.error) { setSaving(false); toast("error", t.errors.generic); return; }
      uploaded = `storage:${path}`;
    }
    const row = offerRow({ ...parsed.data, image_url: uploaded ?? parsed.data.image_url });
    const { error } = editingId ? await supabase.from("offers").update(row).eq("id", editingId) : await supabase.from("offers").insert(row);
    setSaving(false);
    if (error) { await removeFiles([uploaded]); toast("error", t.errors.generic); return; }
    if (previous && previous !== row.image_url) await removeFiles([previous]);
    setFile(null);
    toast("success", t.offer.saved); setDraft(null); setEditingId(null);
    await refresh();
  }
  async function remove(id: string) {
    const image = offers.data?.find((o) => o.id === id)?.image_url ?? null;
    const { error } = await supabase.from("offers").delete().eq("id", id);
    if (error) { toast("error", t.errors.generic); return; }
    await removeFiles([image]);
    toast("success", t.offer.deleted); setDeleteId(null);
    if (editingId === id) { setDraft(null); setEditingId(null); }
    await refresh();
  }

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="min-w-0" aria-labelledby="offers-list">
        <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h1 id="offers-list" className="text-3xl">{t.admin.offers}</h1><Button size="sm" onClick={() => open(null)}>{t.offer.create}</Button></div>
        {offers.isPending ? <Spinner label={t.common.loading} /> : offers.isError ? <Alert tone="error">{t.common.errorBody}</Alert>
          : offers.data.length === 0 ? <Card><p className="text-sm text-muted-foreground">{t.offer.none}</p></Card>
          : <ul className="space-y-4">{offers.data.map((o) => (
            <li key={o.id}><Card>
              {(() => { const picture = offerPicture(o, images.data, dishImage(o.item_id)); return (
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0"><h2 className="min-w-0 break-words text-lg font-semibold">{pick(o, "title", lang)}</h2>
                    <p className={isRunning(o) ? "mt-1 text-sm font-semibold text-success" : "mt-1 text-sm font-semibold text-muted-foreground"}>{isRunning(o) ? t.offer.running : t.offer.notRunning}</p></div>
                  {picture ? <OfferPicture src={picture} offer={o} t={t} className="h-20 w-20 sm:h-20 sm:w-20" /> : <OfferPill offer={o} t={t} />}
                </div>
              ); })()}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => open(o)}>{t.offer.edit}</Button>
                {deleteId === o.id
                  ? <><Button size="sm" variant="danger" onClick={() => void remove(o.id)}>{t.offer.confirmDelete}</Button><Button size="sm" variant="ghost" onClick={() => setDeleteId(null)}>{t.common.cancel}</Button></>
                  : <Button size="sm" variant="ghost" onClick={() => setDeleteId(o.id)}>{t.offer.delete}</Button>}
              </div>
            </Card></li>
          ))}</ul>}
      </section>
      {draft && (
        <section className="min-w-0" aria-labelledby="offer-form">
          <Card>
            <h2 id="offer-form" className="mb-4 text-xl">{editingId ? t.offer.edit : t.offer.create}</h2>
            <form onSubmit={(e) => void save(e)} className="space-y-4" noValidate>
              <Field label={`${t.offer.title} (Français)`} value={draft.title_fr} onChange={(e) => set({ title_fr: e.target.value })} maxLength={80} required />
              <Field label={`${t.offer.title} (English)`} value={draft.title_en} onChange={(e) => set({ title_en: e.target.value })} maxLength={80} />
              <Field label={`${t.offer.title} (العربية)`} value={draft.title_ar} onChange={(e) => set({ title_ar: e.target.value })} maxLength={80} dir="rtl" />
              <label className="block text-sm font-semibold">{t.editor.description} (Français)<textarea className={areaClass} value={draft.description_fr} onChange={(e) => set({ description_fr: e.target.value })} maxLength={300} /></label>
              <label className="block text-sm font-semibold">{t.editor.description} (English)<textarea className={areaClass} value={draft.description_en} onChange={(e) => set({ description_en: e.target.value })} maxLength={300} /></label>
              <label className="block text-sm font-semibold">{t.editor.description} (العربية)<textarea className={areaClass} dir="rtl" value={draft.description_ar} onChange={(e) => set({ description_ar: e.target.value })} maxLength={300} /></label>
              <label className="block text-sm font-semibold">{t.offer.type}
                <select className={selectClass} value={draft.scope} onChange={(e) => set({ scope: e.target.value as OfferDraft["scope"] })}>
                  <option value="cart">{t.offer.scopeCart}</option><option value="item">{t.offer.scopeItem}</option><option value="category">{t.offer.scopeCategory}</option><option value="delivery">{t.offer.scopeDelivery}</option>
                </select>
              </label>
              {draft.scope === "item" && <label className="block text-sm font-semibold">{t.editor.dish}
                <select className={selectClass} value={draft.item_id} onChange={(e) => set({ item_id: e.target.value })}><option value="">{t.editor.choose}</option>{(menu.data?.items ?? []).map((i) => <option key={i.id} value={i.id}>{pick(i, "name", lang)}</option>)}</select>
              </label>}
              {draft.scope === "category" && <label className="block text-sm font-semibold">{t.offer.category}
                <select className={selectClass} value={draft.category_id} onChange={(e) => set({ category_id: e.target.value })}><option value="">{t.offer.chooseCategory}</option>{(menu.data?.categories ?? []).map((c) => <option key={c.id} value={c.id}>{pick(c, "name", lang)}</option>)}</select>
              </label>}
              {draft.scope !== "delivery" && <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold">{t.offer.discountKind}
                  <select className={selectClass} value={draft.kind} onChange={(e) => set({ kind: e.target.value as OfferDraft["kind"] })}><option value="percent">{t.offer.percent}</option><option value="fixed">{t.offer.fixed}</option></select>
                </label>
                <Field label={t.offer.value} value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" dir="ltr" />
              </div>}
              <Field label={t.manage.minOrder} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} inputMode="decimal" dir="ltr" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t.offer.starts} hint={t.offer.optionalDate} type="datetime-local" value={draft.starts_at} onChange={(e) => set({ starts_at: e.target.value })} dir="ltr" />
                <Field label={t.offer.ends} hint={t.offer.optionalDate} type="datetime-local" value={draft.ends_at} onChange={(e) => set({ ends_at: e.target.value })} dir="ltr" />
              </div>
              <div>
                <label className="block text-sm font-semibold">{t.offer.image}<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block w-full min-w-0 text-sm font-normal" onChange={(e) => { chooseFile(e.target.files?.[0] ?? null); e.target.value = ""; }} /></label>
                <p className="mt-1.5 text-xs text-muted-foreground">{t.offer.imageHint}</p>
                {imageError && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{t.offer.invalidImage}</p>}
                {(() => {
                  const badge = { scope: draft.scope, kind: draft.kind, value: draft.scope === "delivery" ? 0 : (Number.isFinite(number(value)) ? number(value) : 0) };
                  const own = preview || (draft.image_url && editingId ? images.data?.[editingId] : undefined);
                  const shown = own || (draft.scope === "item" ? dishImage(draft.item_id) : null);
                  if (!shown) return null;
                  return <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                    <OfferPicture src={shown} offer={badge} t={t} />
                    <div className="min-w-0"><p className="text-xs text-muted-foreground">{t.offer.bannerNote}</p>
                      {(file || draft.image_url) && <Button type="button" size="sm" variant="ghost" className="mt-1" onClick={() => { setFile(null); set({ image_url: "" }); }}>{t.offer.removeImage}</Button>}</div>
                  </div>;
                })()}
              </div>
              <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-primary" checked={draft.is_active} onChange={(e) => set({ is_active: e.target.checked })} />{t.offer.active}</label>
              {invalid && <Alert tone="error">{t.offer.invalid}</Alert>}
              <div className="flex flex-wrap gap-2"><Button type="submit" loading={saving}>{t.common.save}</Button><Button type="button" variant="ghost" onClick={() => { setDraft(null); setEditingId(null); }}>{t.common.cancel}</Button></div>
            </form>
          </Card>
        </section>
      )}
    </div>
  );
}
