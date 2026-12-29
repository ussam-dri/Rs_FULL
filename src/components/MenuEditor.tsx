import { useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n, pick } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { fetchEditorMenu, itemDraft, groupDraft, menuEditSchema, type EditorMenu, type MenuEdit } from "@/lib/menu-editor";
import { Alert, Button, Card, Field, Spinner } from "./ui";

export function MenuEditor() {
 const {t,lang}=useI18n();
 const menu=useQuery({queryKey:["admin-menu"],queryFn:fetchEditorMenu});
 const [id,setId]=useState(""); const [search,setSearch]=useState("");
 if(menu.isPending)return <Spinner label={t.common.loading}/>;
 if(menu.isError)return <Alert tone="error">{t.errors.generic}</Alert>;
 return <section className="min-w-0 space-y-5"><h1 className="text-3xl">{t.editor.title}</h1><Field label={t.editor.search} value={search} onChange={e=>setSearch(e.target.value)}/><label className="block text-sm font-semibold">{t.editor.dish}<select className="mt-2 min-h-12 w-full rounded-2xl border bg-surface px-4" value={id} onChange={e=>setId(e.target.value)}><option value="">{t.editor.choose}</option>{menu.data.items.filter(i=>pick(i,"name",lang).toLowerCase().includes(search.toLowerCase())).map(i=><option key={i.id} value={i.id}>{pick(i,"name",lang)}</option>)}</select></label>{id&&<EditForm key={id} id={id} menu={menu.data}/>}</section>;
}
function EditForm({id,menu}:{id:string;menu:EditorMenu}) {
 const {t}=useI18n(); const qc=useQueryClient();
 const [draft,setDraft]=useState(()=>itemDraft(menu,id)); const [file,setFile]=useState<File|null>(null); const [error,setError]=useState(""); const [saved,setSaved]=useState(false);
 const [preview,setPreview]=useState("");
 const change=(fn:(d:MenuEdit)=>MenuEdit)=>{setDraft(fn);setSaved(false);setError("");};
 const mutation=useMutation({mutationFn:async()=>{
  const parsed=menuEditSchema.safeParse(draft); if(!parsed.success)throw new Error("INVALID_MENU");
  const data=parsed.data;
  let path:string|undefined;
  if(file){
   if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>5*1024*1024)throw new Error("INVALID_IMAGE");
   path=`${id}/${crypto.randomUUID()}.${file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp"}`;
   const upload=await supabase.storage.from("menu-images").upload(path,file); if(upload.error)throw upload.error;
   data.item.image_url=`storage:${path}`;
  }
  const result=await supabase.rpc("admin_save_menu_item",{p_item_id:id,p_item:data.item,p_variants:data.variants,p_groups:data.groups});
  if(result.error){if(path)await supabase.storage.from("menu-images").remove([path]);throw result.error;}
  return data;
 },onSuccess:async data=>{setDraft(data);setFile(null);setPreview("");setSaved(true);await Promise.all([qc.invalidateQueries({queryKey:["admin-menu"]}),qc.invalidateQueries({queryKey:["menu"]}),qc.invalidateQueries({queryKey:["quote"]})]);},onError:e=>setError(e.message==="INVALID_MENU"?t.editor.invalid:e.message==="INVALID_IMAGE"?t.editor.imageHelp:t.errors.generic)});
 const localized=(value:{name_fr:string;name_en:string;name_ar:string},update:(key:"name_fr"|"name_en"|"name_ar",text:string)=>void)=><div className="grid min-w-0 gap-3 sm:grid-cols-3">{(["fr","en","ar"] as const).map(l=><Field key={l} label={`${t.editor.name} (${l.toUpperCase()})`} dir={l==="ar"?"rtl":undefined} value={value[`name_${l}`]} onChange={e=>update(`name_${l}`,e.target.value)}/>)}</div>;
 function submit(e:FormEvent){e.preventDefault();setSaved(false);setError("");mutation.mutate();}
 return <form onSubmit={submit} className="min-w-0 space-y-5"><fieldset disabled={mutation.isPending} className="min-w-0 space-y-5"><Card><div role="group" aria-label={t.editor.dish}>
  {localized(draft.item,(key,value)=>change(d=>({...d,item:{...d.item,[key]:value}})))}
  <div className="mt-4 grid min-w-0 gap-4 sm:grid-cols-3">{(["fr","en","ar"] as const).map(l=><label key={l} className="min-w-0 text-sm font-semibold">{t.editor.description} ({l.toUpperCase()})<textarea rows={4} dir={l==="ar"?"rtl":"ltr"} className="mt-2 w-full rounded-2xl border p-3 font-normal" value={draft.item[`description_${l}`]} onChange={e=>change(d=>({...d,item:{...d.item,[`description_${l}`]:e.target.value}}))}/></label>)}</div>
  <Field className="mt-4" label={t.editor.price} inputMode="decimal" type="number" min="0" step="0.01" value={Number.isNaN(draft.item.price)?"":draft.item.price} onChange={e=>change(d=>({...d,item:{...d.item,price:e.target.value===""?NaN:Number(e.target.value)}}))}/>
  <Field className="mt-4" label={t.editor.imageUrl} value={draft.item.image_url} onChange={e=>{setPreview("");setFile(null);change(d=>({...d,item:{...d.item,image_url:e.target.value}}));}}/>
  <label className="mt-4 block text-sm font-semibold">{t.editor.upload}<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block w-full min-w-0 text-sm" onChange={e=>{const next=e.target.files?.[0]??null;setFile(next);setSaved(false);setError("");if(next){if(!["image/png","image/jpeg","image/webp"].includes(next.type)||next.size>5*1024*1024){setError(t.editor.imageHelp);setFile(null);return;}const reader=new FileReader();reader.onload=()=>setPreview(String(reader.result));reader.readAsDataURL(next);}else setPreview("");}}/></label><p className="mt-2 text-xs text-muted-foreground">{t.editor.imageHelp}</p>
  {(preview||menu.images.has(draft.item.image_url)||draft.item.image_url.startsWith("https://")||draft.item.image_url.startsWith("/__l5e/assets-v1/"))&&<img src={preview||menu.images.get(draft.item.image_url)||draft.item.image_url} alt="" width={160} height={160} className="mt-3 h-40 w-40 rounded-2xl object-cover"/>}
 </div></Card>
 {draft.variants.length>0&&<Card><h2 className="mb-4 text-xl">{t.editor.sizes}</h2><div className="space-y-5">{draft.variants.map((v,i)=><div key={v.id} className="space-y-3 border-b pb-4">{localized(v,(key,value)=>change(d=>({...d,variants:d.variants.map((v,n)=>n===i?{...v,[key]:value}:v)})))}<Field label={t.editor.price} type="number" min="0" step="0.01" value={Number.isNaN(v.price)?"":v.price} onChange={e=>change(d=>({...d,variants:d.variants.map((v,n)=>n===i?{...v,price:e.target.value===""?NaN:Number(e.target.value)}:v)}))}/><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={v.is_available} onChange={e=>change(d=>({...d,variants:d.variants.map((v,n)=>n===i?{...v,is_available:e.target.checked}:v)}))}/>{t.editor.available}</label></div>)}</div></Card>}
 <Card><h2 className="mb-3 text-xl">{t.editor.options}</h2><Alert tone="info">{t.editor.shared}</Alert><div className="mt-3 grid gap-2 sm:grid-cols-2">{menu.groups.map(g=><label key={g.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={draft.groups.some(x=>x.id===g.id)} onChange={e=>change(d=>({...d,groups:e.target.checked?[...d.groups,groupDraft(menu,g.id)]:d.groups.filter(x=>x.id!==g.id)}))}/>{g.name_fr}</label>)}</div></Card>
 {draft.groups.map((g,i)=>{const update=(fn:(g:MenuEdit["groups"][number])=>MenuEdit["groups"][number])=>change(d=>({...d,groups:d.groups.map((g,n)=>n===i?fn(g):g)}));return <Card key={g.id}><h3 className="mb-4 text-xl">{g.name_fr}</h3><Field label={t.editor.group} value={g.name_fr} onChange={e=>update(g=>({...g,name_fr:e.target.value}))}/><div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label={t.editor.minimum} type="number" min="0" value={Number.isNaN(g.min_select)?"":g.min_select} onChange={e=>update(g=>({...g,min_select:e.target.value===""?NaN:Number(e.target.value)}))}/><Field label={t.editor.maximum} type="number" min="0" value={Number.isNaN(g.max_select)?"":g.max_select} onChange={e=>update(g=>({...g,max_select:e.target.value===""?NaN:Number(e.target.value)}))}/></div><div className="mt-5 space-y-5">{g.options.map((o,j)=><div key={o.id} className="space-y-3 border-t pt-4">{localized(o,(key,value)=>update(g=>({...g,options:g.options.map((o,n)=>n===j?{...o,[key]:value}:o)})))}<Field label={t.editor.price} type="number" min="0" step="0.01" value={Number.isNaN(o.price)?"":o.price} onChange={e=>update(g=>({...g,options:g.options.map((o,n)=>n===j?{...o,price:e.target.value===""?NaN:Number(e.target.value)}:o)}))}/><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={o.is_available} onChange={e=>update(g=>({...g,options:g.options.map((o,n)=>n===j?{...o,is_available:e.target.checked}:o)}))}/>{t.editor.available}</label></div>)}</div><Button className="mt-4" type="button" variant="outline" onClick={()=>update(g=>({...g,options:[...g.options,{id:crypto.randomUUID(),name_fr:"",name_en:"",name_ar:"",price:0,is_available:true,sort_order:g.options.length}]}))}>{t.editor.addOption}</Button></Card>;})}
 </fieldset>{error&&<Alert tone="error">{error}</Alert>}{saved&&<Alert tone="success">{t.editor.saved}</Alert>}<Button block type="submit" loading={mutation.isPending}>{t.common.save}</Button></form>;
}
