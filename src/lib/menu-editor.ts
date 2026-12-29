import { z } from "zod";
import { menuImagePath } from "./menu-images";
import { supabase } from "@/integrations/supabase/client";

const uuid = z.string().regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i);
const localized = { name_fr: z.string().trim().min(1), name_en: z.string(), name_ar: z.string() };
const price = z.number().finite().min(0);
const option = z.object({ id: uuid, ...localized, price, is_available: z.boolean(), sort_order: z.number().int() });
const group = z.object({ id: uuid, name_fr: z.string().trim().min(1), min_select: z.number().int().min(0), max_select: z.number().int().min(1), sort_order: z.number().int(), options: z.array(option) }).refine((g) => g.max_select >= g.min_select && g.options.filter((o) => o.is_available).length >= g.min_select);
export const menuEditSchema = z.object({
  item: z.object({ ...localized, description_fr: z.string(), description_en: z.string(), description_ar: z.string(), price, image_url: z.string().refine((url) => !url || /^\/__l5e\/assets-v1\/[a-f0-9-]+\/[a-f0-9-]+\.webp$/.test(url) || /^storage:[a-f0-9-]+\/[a-f0-9-]+\.(png|jpg|webp)$/.test(url) || (() => { try { return new URL(url).protocol === "https:"; } catch { return false; } })()) }),
  variants: z.array(z.object({ id: uuid, ...localized, price, is_available: z.boolean() })),
  groups: z.array(group),
});
export type MenuEdit = z.infer<typeof menuEditSchema>;
export async function fetchEditorMenu() {
  const all = async <T,>(load: (offset: number) => PromiseLike<{ data: T[] | null; error: unknown }>) => {
    const rows: T[] = [];
    for (;;) { const { data, error } = await load(rows.length); if (error) throw error; if (!data?.length) return rows; rows.push(...data); }
  };
  const [items, categories, variants, groups, options, links] = await Promise.all([
    all((n) => supabase.from("items").select("*").eq("is_archived", false).order("sort_order").order("id").range(n,n+499)),
    all((n) => supabase.from("categories").select("*").order("sort_order").order("id").range(n,n+499)),
    all((n) => supabase.from("item_variants").select("*").order("sort_order").order("id").range(n,n+499)),
    all((n) => supabase.from("additive_groups").select("*").eq("is_archived", false).order("sort_order").order("id").range(n,n+499)),
    all((n) => supabase.from("additives").select("*").order("sort_order").order("id").range(n,n+499)),
    all((n) => supabase.from("item_additive_groups").select("*").order("item_id").order("group_id").range(n,n+499)),
  ]);
  const paths=items.flatMap((i)=>{const path=menuImagePath(i.image_url);return path?[path]:[];});
  const images=new Map<string,string>();
  if(paths.length){const {data,error}=await supabase.storage.from("menu-images").createSignedUrls(paths,3600);if(error)throw error;for(const image of data??[])if(image.path&&image.signedUrl)images.set(`storage:${image.path}`,image.signedUrl);}
  return { items, categories, variants, groups, options, links, images };
}
export type EditorMenu = Awaited<ReturnType<typeof fetchEditorMenu>>;
export function itemDraft(menu: EditorMenu, id: string): MenuEdit {
  const item = menu.items.find((i) => i.id === id)!;
  const names = (i: {name_fr: string; name_en: string|null; name_ar: string|null}) => ({name_fr:i.name_fr,name_en:i.name_en??"",name_ar:i.name_ar??""});
  return { item: {...names(item), description_fr:item.description_fr??"",description_en:item.description_en??"",description_ar:item.description_ar??"",price:Number(item.price),image_url:item.image_url??""},
    variants:menu.variants.filter((v)=>v.item_id===id).map((v)=>({id:v.id,...names(v),price:Number(v.price),is_available:v.is_available})),
    groups:menu.groups.filter((g)=>menu.links.some((l)=>l.item_id===id&&l.group_id===g.id)).map((g)=>groupDraft(menu,g.id)) };
}
export function groupDraft(menu: EditorMenu, id: string): MenuEdit["groups"][number] {
 const g=menu.groups.find((g)=>g.id===id)!;
 return {id:g.id,name_fr:g.name_fr,min_select:g.min_select,max_select:g.max_select,sort_order:g.sort_order,options:menu.options.filter((o)=>o.group_id===id).map((o)=>({id:o.id,name_fr:o.name_fr,name_en:o.name_en??"",name_ar:o.name_ar??"",price:Number(o.price),is_available:o.is_available,sort_order:o.sort_order}))};
}
