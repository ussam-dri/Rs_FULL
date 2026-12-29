alter table public.offers add column image_url text;
alter table public.offers add constraint offers_image_url_format check (image_url is null or image_url ~ '^storage:offers/[0-9a-f-]{36}\.(png|jpg|webp)$');
comment on column public.offers.image_url is 'Optional picture uploaded by a manager, stored privately as storage:offers/<uuid>.<ext> in the menu-images bucket.';