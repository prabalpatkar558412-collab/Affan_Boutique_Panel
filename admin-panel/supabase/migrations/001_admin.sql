-- Affan Boutique initial backend. Apply once to a NEW/shared project after review.
-- No customer/product sample data, destructive drops or service-role credentials.
-- Deliberately fails on pre-existing relation names rather than silently altering them.
begin;
create table public.admin_users (
 id uuid primary key references auth.users(id), name text not null,
 role text not null check(role in ('super_admin','product_manager','order_manager','content_manager','inventory_manager','support_manager')),
 active boolean not null default true, created_at timestamptz not null default now()
);
create function public.can_manage(resource text) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.admin_users where id=auth.uid() and active and (
 role='super_admin' or
 (role='product_manager' and resource in ('products','categories','collections','inventory','coupons','media')) or
 (role='order_manager' and resource in ('orders','customers','payments','shipping')) or
 (role='content_manager' and resource in ('homepage','hero_banners','promotional_banners','splash','announcements','media')) or
 (role='inventory_manager' and resource='inventory') or
 (role='support_manager' and resource in ('customers','support'))));
$$;
revoke all on function public.can_manage(text) from public;
grant execute on function public.can_manage(text) to anon,authenticated;
alter table public.admin_users enable row level security;
create policy admin_read on public.admin_users for select to authenticated using(id=auth.uid() or public.can_manage('admin_users'));
create policy admin_write on public.admin_users for all to authenticated using(public.can_manage('admin_users')) with check(public.can_manage('admin_users'));
grant select,insert,update on public.admin_users to authenticated;
create table public.activity (
 id uuid primary key default gen_random_uuid(),actor uuid,resource text not null,action text not null,
 record_id uuid,created_at timestamptz not null default now()
);
alter table public.activity enable row level security;
create policy activity_read on public.activity for select to authenticated using(public.can_manage('activity'));
grant select on public.activity to authenticated;
create function public.log_admin_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.activity(actor,resource,action,record_id) values(auth.uid(),TG_TABLE_NAME,TG_OP,coalesce(NEW.id,OLD.id));
 if TG_OP='DELETE' then return OLD; end if;return NEW;
end;$$;
revoke all on function public.log_admin_change() from public;
create trigger admin_audit after insert or update or delete on public.admin_users for each row execute function public.log_admin_change();
-- Flexible content documents are versioned; variants/orders are guarded by transactional RPCs.
do $$ declare relation_name text; begin
 foreach relation_name in array array['products','categories','collections','inventory','orders','customers','coupons','homepage','hero_banners','promotional_banners','splash','announcements','media','payments','shipping','support','settings'] loop
 execute format('create table public.%I (id uuid primary key default gen_random_uuid(), data jsonb not null check(jsonb_typeof(data)=''object''), version integer not null default 1 check(version>0), created_at timestamptz not null default now(), updated_at timestamptz not null default now())',relation_name);
 execute format('alter table public.%I enable row level security',relation_name);
 execute format('create policy admin_select on public.%I for select to authenticated using(public.can_manage(%L))',relation_name,relation_name);
 execute format('create index %I on public.%I(created_at desc)',relation_name||'_created_at',relation_name);
 execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function public.log_admin_change()',relation_name);
 execute format('grant select on public.%I to authenticated',relation_name);
 if relation_name not in ('orders','payments') then
 execute format('create policy admin_insert on public.%I for insert to authenticated with check(public.can_manage(%L))',relation_name,relation_name);
 execute format('grant insert on public.%I to authenticated',relation_name);
 end if;
 if relation_name not in ('orders','payments','inventory') then
 execute format('create policy admin_update on public.%I for update to authenticated using(public.can_manage(%L)) with check(public.can_manage(%L))',relation_name,relation_name,relation_name);
 execute format('grant update on public.%I to authenticated',relation_name);
 end if;
 if relation_name not in ('orders','payments','inventory','media') then
 execute format('create policy admin_delete on public.%I for delete to authenticated using(public.can_manage(%L))',relation_name,relation_name);
 execute format('grant delete on public.%I to authenticated',relation_name);
 end if;
 end loop;
end $$;
-- Uniqueness belongs to the database, independent of the admin form.
create unique index products_sku on public.products((data->>'sku'));
create unique index products_slug on public.products((data->>'slug'));
create unique index categories_slug on public.categories((data->>'slug'));
create unique index collections_slug on public.collections((data->>'slug'));
create unique index inventory_sku on public.inventory((data->>'sku'));
create unique index inventory_variant on public.inventory((data->>'product_id'),(data->>'size'),(data->>'colour'));
create unique index coupons_code on public.coupons(upper(data->>'code'));
create unique index singleton_settings on public.settings((true));
create unique index singleton_splash on public.splash((true));
alter table public.products add constraint product_values check(
 coalesce(length(data->>'name'),0)>0 and coalesce(length(data->>'sku'),0)>0 and
 (data->>'price_minor')::numeric>=0 and (data->>'price_minor')::numeric=trunc((data->>'price_minor')::numeric) and
 (not data ? 'sale_price_minor' or (data->>'sale_price_minor')::numeric between 0 and (data->>'price_minor')::numeric) and
 data->>'status' in ('draft','published','archived'));
alter table public.inventory add constraint stock_values check(
 data ?& array['product_id','stock','sku','size','colour'] and
 (data->>'stock')::numeric>=0 and (data->>'stock')::numeric=trunc((data->>'stock')::numeric));
alter table public.orders add constraint order_status check(data->>'status' in ('pending','confirmed','processing','packed','shipped','delivered','cancelled','returned'));
alter table public.coupons add constraint coupon_values check(
 data ?& array['code','type','value'] and data->>'type' in ('percentage','fixed') and
 (data->>'value')::numeric>0 and (data->>'value')::numeric=trunc((data->>'value')::numeric) and
 (data->>'type'<>'percentage' or (data->>'value')::numeric<=100));
-- Public catalogue/content reads expose only published/active documents.
do $$ declare relation_name text; begin
 foreach relation_name in array array['products','homepage','hero_banners','promotional_banners'] loop
 execute format('create policy storefront_read on public.%I for select to anon,authenticated using(data->>''status''=''published'')',relation_name);
 execute format('grant select on public.%I to anon',relation_name);
 end loop;
 foreach relation_name in array array['categories','collections','announcements'] loop
 execute format('create policy storefront_read on public.%I for select to anon,authenticated using(data->>''active''=''true'')',relation_name);
 execute format('grant select on public.%I to anon',relation_name);
 end loop;
end $$;
-- Public settings deliberately use a limited view so business policies cannot leak secrets.
create view public.storefront_settings with (security_barrier=true) as
 select id,jsonb_build_object('name',data->'name','whatsapp',data->'whatsapp','privacy',data->'privacy','terms',data->'terms','returns',data->'returns','shipping_policy',data->'shipping_policy','maintenance',data->'maintenance') as data from public.settings;
grant select on public.storefront_settings to anon,authenticated;
create view public.storefront_splash with (security_barrier=true) as
 select id,data from public.splash;
grant select on public.storefront_splash to anon,authenticated;
-- Owner-aware customers can read only their own document. IDs must equal Auth UUIDs.
create policy own_customer on public.customers for select to authenticated using(id=auth.uid());
create policy own_orders on public.orders for select to authenticated using(data->>'customer_id'=auth.uid()::text);
-- Reference validation and optimistic concurrency apply even to direct API calls.
create function public.validate_document() returns trigger language plpgsql set search_path=public as $$
begin
 if TG_OP='UPDATE' then
  if NEW.version<>OLD.version+1 then raise exception 'Record changed. Refresh before saving.';end if;
  NEW.updated_at=now();
 end if;
 if TG_TABLE_NAME='inventory' and not exists(select 1 from public.products where id=(NEW.data->>'product_id')::uuid) then raise exception 'Product does not exist or is inaccessible';end if;
 if TG_TABLE_NAME='products' and NEW.data ? 'category' and not exists(select 1 from public.categories where id::text=NEW.data->>'category') then raise exception 'Category does not exist or is inaccessible';end if;
 if TG_TABLE_NAME in ('hero_banners','promotional_banners') then
  if NEW.data ? 'duration' and ((NEW.data->>'duration')::numeric<0.5 or (NEW.data->>'duration')::numeric>10) then raise exception 'Invalid animation duration';end if;
  if coalesce(NEW.data->>'destination','')<>'' and NEW.data->>'destination' !~ '^/(shop|product|categories|collections)([/?]|$)' then raise exception 'Invalid destination';end if;
 end if;
 if TG_TABLE_NAME='splash' then
  if NEW.data ? 'swing_duration' and (NEW.data->>'swing_duration')::numeric not between 0.5 and 5 then raise exception 'Invalid swing duration';end if;
  if NEW.data ? 'shutter_duration' and (NEW.data->>'shutter_duration')::numeric not between 0.5 and 5 then raise exception 'Invalid shutter duration';end if;
 end if;
 return NEW;
end;$$;
do $$ declare relation_name text; begin
 foreach relation_name in array array['products','categories','collections','inventory','orders','customers','coupons','homepage','hero_banners','promotional_banners','splash','announcements','media','payments','shipping','support','settings'] loop
 execute format('create trigger validate_document before insert or update on public.%I for each row execute function public.validate_document()',relation_name);
 end loop;
end $$;
create function public.protect_references() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if TG_TABLE_NAME='products' and (exists(select 1 from inventory where data->>'product_id'=OLD.id::text) or exists(select 1 from orders where data->'items' @> jsonb_build_array(jsonb_build_object('product_id',OLD.id)))) then raise exception 'Product is referenced. Archive it instead.';end if;
 if TG_TABLE_NAME='categories' and exists(select 1 from products where data->>'category'=OLD.id::text) then raise exception 'Category has products. Deactivate it instead.';end if;
 return OLD;
end;$$;
create trigger product_delete before delete on public.products for each row execute function public.protect_references();
create trigger category_delete before delete on public.categories for each row execute function public.protect_references();
-- The last super administrator must not be disabled, preventing accidental lockout.
create function public.protect_last_admin() returns trigger language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(8347291);
 if OLD.role='super_admin' and OLD.active and (NEW.role<>'super_admin' or not NEW.active) and not exists(select 1 from admin_users where id<>OLD.id and role='super_admin' and active) then raise exception 'Cannot remove the last active Super Admin';end if;
 return NEW;
end;$$;
create trigger protect_last_admin before update on public.admin_users for each row execute function public.protect_last_admin();
create table public.stock_adjustments(id uuid primary key default gen_random_uuid(),variant_id uuid not null references public.inventory(id),delta integer not null,reason text not null,actor uuid,created_at timestamptz not null default now());
alter table public.stock_adjustments enable row level security;
create policy stock_history_read on public.stock_adjustments for select to authenticated using(public.can_manage('inventory'));
grant select on public.stock_adjustments to authenticated;
create function public.adjust_stock(variant_id uuid,delta integer,reason text,expected_version integer) returns void language plpgsql security definer set search_path=public as $$
declare v inventory;begin
 if not public.can_manage('inventory') then raise exception 'Forbidden';end if;
 if delta=0 or reason is null or length(trim(reason))=0 or length(reason)>500 then raise exception 'Adjustment and reason are required';end if;
 select * into v from inventory where id=variant_id for update;
 if not found or v.version<>expected_version then raise exception 'Stock changed. Refresh before adjusting.';end if;
 if (v.data->>'stock')::integer+delta<0 then raise exception 'Insufficient stock';end if;
 update inventory set data=jsonb_set(data,'{stock}',to_jsonb((v.data->>'stock')::integer+delta)),version=version+1 where id=variant_id;
 insert into stock_adjustments(variant_id,delta,reason,actor) values(variant_id,delta,reason,auth.uid());
end;$$;
revoke all on function public.adjust_stock(uuid,integer,text,integer) from public;
grant execute on function public.adjust_stock(uuid,integer,text,integer) to authenticated;
create table public.order_status_history(id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id),previous_status text,next_status text not null,actor uuid,created_at timestamptz not null default now());
alter table public.order_status_history enable row level security;
create policy order_history_read on public.order_status_history for select to authenticated using(public.can_manage('orders'));
grant select on public.order_status_history to authenticated;
create function public.transition_order(order_id uuid,next_status text,expected_version integer) returns void language plpgsql security definer set search_path=public as $$
declare o orders;item jsonb;previous text;allowed text[];begin
 if not public.can_manage('orders') then raise exception 'Forbidden';end if;
 select * into o from orders where id=order_id for update;
 if not found or o.version<>expected_version then raise exception 'Order changed. Refresh before updating.';end if;
 previous=o.data->>'status';
 allowed=case previous when 'pending' then array['confirmed','cancelled'] when 'confirmed' then array['processing','cancelled'] when 'processing' then array['packed','cancelled'] when 'packed' then array['shipped','cancelled'] when 'shipped' then array['delivered','returned'] when 'delivered' then array['returned'] else array[]::text[] end;
 if not next_status=any(allowed) then raise exception 'Invalid order status transition';end if;
 -- Orders must be created with stock_reserved=true by an atomic checkout implementation.
 -- Existing historical orders are never assumed to have reserved inventory.
 if next_status in ('cancelled','returned') and o.data->>'stock_reserved'='true' and coalesce(o.data->>'stock_restored','false')<>'true' then
  perform 1 from inventory where id in (select (value->>'variant_id')::uuid from jsonb_array_elements(o.data->'items')) order by id for update;
  for item in select value from jsonb_array_elements(o.data->'items') loop
   if (item->>'quantity')::integer<=0 then raise exception 'Invalid order quantity';end if;
   update inventory set data=jsonb_set(data,'{stock}',to_jsonb((data->>'stock')::integer+(item->>'quantity')::integer)),version=version+1 where id=(item->>'variant_id')::uuid;
   if not found then raise exception 'Order variant missing';end if;
   insert into stock_adjustments(variant_id,delta,reason,actor) values((item->>'variant_id')::uuid,(item->>'quantity')::integer,'Order '||order_id||' '||next_status,auth.uid());
  end loop;
  o.data=jsonb_set(o.data,'{stock_restored}','true');
 end if;
 update orders set data=jsonb_set(o.data,'{status}',to_jsonb(next_status)),version=version+1 where id=order_id;
 insert into order_status_history(order_id,previous_status,next_status,actor) values(order_id,previous,next_status,auth.uid());
end;$$;
revoke all on function public.transition_order(uuid,text,integer) from public;
grant execute on function public.transition_order(uuid,text,integer) to authenticated;
-- A pricing boundary for a future atomic checkout. It does not redeem or reserve coupons.
create function public.quote_coupon(code text,subtotal_minor bigint,customer_id uuid,product_ids uuid[],category_ids uuid[]) returns bigint language plpgsql security definer set search_path=public as $$
declare c jsonb;discount bigint;begin
 if customer_id is distinct from auth.uid() then raise exception 'Unauthorized';end if;
 if subtotal_minor<0 then raise exception 'Invalid subtotal';end if;
 select data into c from coupons where upper(data->>'code')=upper(code) and data->>'active'='true';
 if c is null then raise exception 'Coupon unavailable';end if;
 if coalesce(c->>'starts_at','')<>'' and (c->>'starts_at')::date>current_date then raise exception 'Coupon has not started';end if;
 if coalesce(c->>'expires_at','')<>'' and (c->>'expires_at')::date<current_date then raise exception 'Coupon expired';end if;
 if subtotal_minor<coalesce((c->>'minimum_minor')::bigint,0) then raise exception 'Minimum spend not met';end if;
 if jsonb_array_length(coalesce(c->'customer_ids','[]'))>0 and not c->'customer_ids' @> to_jsonb(array[customer_id::text]) then raise exception 'Customer not eligible';end if;
 if jsonb_array_length(coalesce(c->'product_ids','[]'))>0 and not exists(select 1 from unnest(product_ids) p where c->'product_ids' @> to_jsonb(array[p::text])) then raise exception 'Products not eligible';end if;
 if jsonb_array_length(coalesce(c->'category_ids','[]'))>0 and not exists(select 1 from unnest(category_ids) p where c->'category_ids' @> to_jsonb(array[p::text])) then raise exception 'Categories not eligible';end if;
 -- Do not quote capped coupons without atomic redemption/usage tracking.
 if c ? 'usage_limit' then raise exception 'Usage-limited coupons require the transactional checkout integration';end if;
 discount=case c->>'type' when 'percentage' then floor(subtotal_minor*(c->>'value')::numeric/100)::bigint else (c->>'value')::bigint end;
 return least(subtotal_minor,discount,coalesce(nullif((c->>'maximum_minor')::bigint,0),discount));
end;$$;
revoke all on function public.quote_coupon(text,bigint,uuid,uuid[],uuid[]) from public;
-- Only a privileged checkout backend may call the quote helper with server-calculated totals.
grant execute on function public.quote_coupon(text,bigint,uuid,uuid[],uuid[]) to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('boutique-media','boutique-media',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy boutique_media_read on storage.objects for select to anon,authenticated using(bucket_id='boutique-media');
create policy boutique_media_upload on storage.objects for insert to authenticated with check(bucket_id='boutique-media' and public.can_manage('media'));
-- No storage delete policy: published references remain safe. Lifecycle deletion needs a reviewed RPC.
commit;
