-- Product categories the owner can manage from the admin.
--
-- Categories were a list in the code (product-taxonomy.ts and catalog-data.ts),
-- so adding one meant a developer and a deploy. They now live in the existing
-- `taxonomies` table as kind = 'category'. `products.category` stays free text:
-- the storefront builds category pages by slugifying it, so a taxonomy row's
-- slug must always equal slugify(name), and a rename has to rewrite the text on
-- every product and promotion that uses it. `rename_product_category` does that
-- in one transaction.
--
-- metadata keys: sku_prefix (two letters that start a generated SKU), emoji.

insert into public.taxonomies (kind, slug, name, sort_order, is_active, metadata)
values
  ('category', 'baby-clothing',     'Baby Clothing',     10, true, '{"sku_prefix":"CL","emoji":"🧸"}'),
  ('category', 'baby-shoes',        'Baby Shoes',        20, true, '{"sku_prefix":"SH","emoji":"👟"}'),
  ('category', 'feeding',           'Feeding',           30, true, '{"sku_prefix":"FD","emoji":"🍼"}'),
  ('category', 'toys',              'Toys',              40, true, '{"sku_prefix":"TY","emoji":"🪁"}'),
  ('category', 'school-essentials', 'School Essentials', 50, true, '{"sku_prefix":"SE","emoji":"🎒"}'),
  ('category', 'nursery',           'Nursery',           60, true, '{"sku_prefix":"NS","emoji":"🌙"}'),
  ('category', 'gift-sets',         'Gift Sets',         70, true, '{"sku_prefix":"GS","emoji":"🎁"}'),
  ('category', 'maternity',         'Maternity',         80, true, '{"sku_prefix":"MT","emoji":"🤍"}'),
  ('category', 'accessories',       'Accessories',       90, true, '{"sku_prefix":"AC","emoji":"🎀"}'),
  ('category', 'clearance',         'Clearance',        100, true, '{"sku_prefix":"CR","emoji":"✨"}')
on conflict (kind, slug) do nothing;

create or replace function public.rename_product_category(p_id uuid, p_name text, p_slug text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  old_name text;
begin
  select name into old_name from public.taxonomies where id = p_id and kind = 'category' for update;
  if old_name is null then
    raise exception 'Category not found';
  end if;
  if old_name = p_name then
    return;
  end if;

  update public.taxonomies set name = p_name, slug = p_slug, updated_at = now() where id = p_id;
  update public.products set category = p_name where category = old_name;
  update public.promotion_categories set category = p_name where category = old_name;
end;
$$;

revoke all on function public.rename_product_category(uuid, text, text) from public, anon, authenticated;
grant execute on function public.rename_product_category(uuid, text, text) to service_role;
