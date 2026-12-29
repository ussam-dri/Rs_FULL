CREATE OR REPLACE FUNCTION public.admin_save_menu_item(p_item_id uuid, p_item jsonb, p_variants jsonb, p_groups jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v jsonb; g jsonb; o jsonb; gid uuid;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
 IF jsonb_typeof(p_item) <> 'object' OR jsonb_typeof(p_variants) <> 'array' OR jsonb_typeof(p_groups) <> 'array' THEN RAISE EXCEPTION 'INVALID_MENU'; END IF;
 IF length(trim(coalesce(p_item->>'name_fr',''))) = 0 OR coalesce((p_item->>'price')::numeric,-1) < 0 THEN RAISE EXCEPTION 'INVALID_MENU'; END IF;
 UPDATE public.items SET name_fr=p_item->>'name_fr', name_en=nullif(p_item->>'name_en',''), name_ar=nullif(p_item->>'name_ar',''), description_fr=p_item->>'description_fr', description_en=p_item->>'description_en', description_ar=p_item->>'description_ar', price=(p_item->>'price')::numeric, image_url=nullif(p_item->>'image_url','') WHERE id=p_item_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_UNAVAILABLE'; END IF;
 FOR v IN SELECT value FROM jsonb_array_elements(p_variants) LOOP
  IF length(trim(coalesce(v->>'name_fr','')))=0 OR coalesce((v->>'price')::numeric,-1)<0 THEN RAISE EXCEPTION 'INVALID_MENU'; END IF;
  UPDATE public.item_variants SET name_fr=v->>'name_fr', name_en=nullif(v->>'name_en',''), name_ar=nullif(v->>'name_ar',''), price=(v->>'price')::numeric, is_available=(v->>'is_available')::boolean WHERE id=(v->>'id')::uuid AND item_id=p_item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'VARIANT_UNAVAILABLE'; END IF;
 END LOOP;
 DELETE FROM public.item_additive_groups WHERE item_id=p_item_id;
 FOR g IN SELECT value FROM jsonb_array_elements(p_groups) LOOP
  gid=(g->>'id')::uuid;
  IF length(trim(coalesce(g->>'name_fr','')))=0 OR coalesce((g->>'min_select')::int,-1)<0 OR coalesce((g->>'max_select')::int,-1)<(g->>'min_select')::int THEN RAISE EXCEPTION 'INVALID_MENU'; END IF;
  UPDATE public.additive_groups SET name_fr=g->>'name_fr', min_select=(g->>'min_select')::int, max_select=(g->>'max_select')::int WHERE id=gid AND NOT is_archived;
  IF NOT FOUND THEN RAISE EXCEPTION 'ADDITIVE_UNAVAILABLE'; END IF;
  INSERT INTO public.item_additive_groups(item_id,group_id,sort_order) VALUES(p_item_id,gid,coalesce((g->>'sort_order')::int,0));
  IF jsonb_typeof(g->'options') <> 'array' THEN RAISE EXCEPTION 'INVALID_MENU'; END IF;
  FOR o IN SELECT value FROM jsonb_array_elements(g->'options') LOOP
   IF length(trim(coalesce(o->>'name_fr','')))=0 OR coalesce((o->>'price')::numeric,-1)<0 THEN RAISE EXCEPTION 'INVALID_MENU'; END IF;
   IF EXISTS(SELECT 1 FROM public.additives WHERE id=(o->>'id')::uuid AND group_id<>gid) THEN RAISE EXCEPTION 'INVALID_MENU'; END IF;
   INSERT INTO public.additives(id,group_id,name_fr,name_en,name_ar,price,is_available,sort_order) VALUES((o->>'id')::uuid,gid,o->>'name_fr',nullif(o->>'name_en',''),nullif(o->>'name_ar',''),(o->>'price')::numeric,(o->>'is_available')::boolean,coalesce((o->>'sort_order')::int,0)) ON CONFLICT(id) DO UPDATE SET name_fr=excluded.name_fr,name_en=excluded.name_en,name_ar=excluded.name_ar,price=excluded.price,is_available=excluded.is_available;
  END LOOP;
 END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_save_menu_item(uuid,jsonb,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_menu_item(uuid,jsonb,jsonb,jsonb) TO authenticated;