DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.admin_save_menu_item(uuid,jsonb,jsonb,jsonb)'::regprocedure) INTO definition;
 definition := replace(definition, '  END LOOP;' || chr(10) || ' END LOOP;', '  END LOOP;' || chr(10) || '  IF (SELECT count(*) FROM public.additives WHERE group_id=gid AND is_available) < (g->>''min_select'')::int THEN RAISE EXCEPTION ''INVALID_MENU''; END IF;' || chr(10) || ' END LOOP;');
 EXECUTE definition;
END $$;