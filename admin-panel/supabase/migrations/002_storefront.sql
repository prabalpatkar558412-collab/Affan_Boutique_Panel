-- Reviewed additive extension for the 001 document schema. Not compatible with an
-- unrelated existing schema: inspect the target project before applying either file.
begin;
create table public.checkout_requests(
 customer_id uuid not null references auth.users(id), checkout_id text not null,
 request_hash text not null,order_id uuid not null references public.orders(id),
 primary key(customer_id,checkout_id)
);
alter table public.checkout_requests enable row level security;
create table public.coupon_redemptions(
 id uuid primary key default gen_random_uuid(),coupon_id uuid not null references public.coupons(id),
 customer_id uuid not null references auth.users(id),order_id uuid not null unique references public.orders(id),
 discount_minor bigint not null,created_at timestamptz not null default now()
);
alter table public.coupon_redemptions enable row level security;
create policy coupon_report on public.coupon_redemptions for select to authenticated using(public.can_manage('coupons'));
grant select on public.coupon_redemptions to authenticated;
create function public.storefront_catalog() returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',p.id,'sku',p.data->>'sku','status','active','name',p.data->>'name',
 'subtitle',coalesce(p.data->>'subtitle',''),'description',coalesce(p.data->>'description',''),
 'category',coalesce((select data->>'slug' from categories where id::text=p.data->>'category'),''),
 'collections',(select coalesce(jsonb_agg(distinct v),'[]') from (
 select case when p.data->>'new_arrival'='true' then 'new' end as v union all
 select case when p.data->>'best_seller'='true' then 'bestsellers' end union all
 select data->>'slug' from collections where data->>'active'='true' and (id::text=p.data->>'collection' or data->'product_ids' @> jsonb_build_array(p.id::text))
 ) labels where v is not null),
 'priceMinor',coalesce(p.data->'sale_price_minor',p.data->'price_minor'),
 'compareAtMinor',case when p.data ? 'sale_price_minor' then p.data->'price_minor' else null end,
 'fabric',coalesce(p.data->>'fabric',''),'care',coalesce(p.data->>'care',''),
 'images',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id::text||'-'||ordinality,'label','Product photograph','alt',p.data->>'name','url',value)),'[]') from jsonb_array_elements_text(coalesce(p.data->'images','[]')) with ordinality),
 'variants',(select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'sku',v.data->>'sku','size',v.data->>'size','colour',v.data->>'colour','stock',(v.data->>'stock')::integer)),'[]') from inventory v where v.data->>'product_id'=p.id::text),
 'sizeOptions',(select coalesce(jsonb_agg(distinct v.data->>'size'),'[]') from inventory v where v.data->>'product_id'=p.id::text),
 'colours',(select coalesce(jsonb_agg(jsonb_build_object('name',colour,'hex','#C5A059')),'[]') from (select distinct data->>'colour' colour from inventory where data->>'product_id'=p.id::text) colours),
 'createdAt',p.created_at,'palette',jsonb_build_array('#F8F5EE','#E8E2D9'),
 'embroideryDetails','','included','[]'::jsonb,'deliveryInformation','','returnExchangePolicy','',
 'relatedProductIds','[]'::jsonb,'reviews','[]'::jsonb
 ) order by p.created_at desc),'[]') from products p where p.data->>'status'='published';
$$;
revoke all on function public.storefront_catalog() from public;
grant execute on function public.storefront_catalog() to anon,authenticated;
create function public.storefront_content() returns jsonb language sql stable security definer set search_path=public as $$
select jsonb_build_object(
 'categories',(select coalesce(jsonb_agg(jsonb_build_object('id',data->>'slug','uuid',id,'title',data->>'name','subtitle',coalesce(data->>'description',''),'image',data->>'image','number','', 'palette',jsonb_build_array('#F8F5EE','#E8E2D9')) order by coalesce((data->>'position')::integer,0)),'[]') from categories where data->>'active'='true'),
 'collections',(select coalesce(jsonb_agg(jsonb_build_object('id',data->>'slug','title',data->>'name') order by coalesce((data->>'position')::integer,0)),'[]') from collections where data->>'active'='true'),
 'hero',(select coalesce(jsonb_agg(data order by coalesce((data->>'position')::integer,0)),'[]') from hero_banners where data->>'status'='published'),
 'promotion',(select coalesce(jsonb_agg(data order by coalesce((data->>'position')::integer,0)),'[]') from promotional_banners where data->>'status'='published'),
 'sections',(select coalesce(jsonb_agg(data order by coalesce((data->>'position')::integer,0)),'[]') from homepage where data->>'status'='published'),
 'announcements',(select coalesce(jsonb_agg(data order by coalesce((data->>'position')::integer,0)),'[]') from announcements where data->>'active'='true'),
 'splash',(select data from splash limit 1));
$$;
revoke all on function public.storefront_content() from public;
grant execute on function public.storefront_content() to anon,authenticated;
create function public.order_receipt(o public.orders) returns jsonb language sql stable as $$
 select jsonb_build_object('status','succeeded','receipt',jsonb_build_object(
 'checkoutId',o.data->>'checkout_id','orderId',o.id,'reference',o.data->>'number',
 'method','cod','paymentStatus','unpaid','currency','PKR','amountMinor',(o.data->>'total_minor')::bigint,
 'confirmedAt',o.created_at,'verified',true,'orderCreated',true,'orderCreatedAt',o.created_at,
 'orderStatus','pending','estimatedDeliveryAt',null));
$$;
revoke all on function public.order_receipt(public.orders) from public;
create function public.create_checkout(request jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid=auth.uid();cart_line jsonb;v inventory;p products;shipping jsonb;c coupons;
 subtotal bigint=0;eligible bigint=0;discount bigint=0;delivery bigint=0;total bigint;items jsonb='[]';
 quantity integer;unit_price bigint;o orders;prior checkout_requests;shipping_id uuid;result_id uuid=gen_random_uuid();
begin
 if uid is null then raise exception 'Sign in before placing an order';end if;
 if not request ?& array['method','currency','checkoutId','items','deliveryAddress','contact'] then raise exception 'Incomplete checkout request';end if;
 if request->>'method'<>'cod' or request->>'currency'<>'PKR' then raise exception 'Only configured Cash on Delivery orders are supported';end if;
 if exists(select 1 from settings where data->>'maintenance'='true' or data->>'cod'='false') then raise exception 'Checkout is currently unavailable';end if;
 if exists(select 1 from customers where id=uid and data->>'status'='suspended') then raise exception 'Customer account is suspended';end if;
 if coalesce(length(request->>'checkoutId'),0) not between 1 and 200 then raise exception 'Invalid checkout ID';end if;
 if jsonb_typeof(request->'items')<>'array' or jsonb_array_length(request->'items') not between 1 and 100 then raise exception 'Invalid order items';end if;
 if request#>>'{deliveryAddress,country}'<>'PK' or coalesce(length(request#>>'{deliveryAddress,city}'),0)<2 or coalesce(length(request#>>'{deliveryAddress,addressLine1}'),0)<5 or coalesce(length(request#>>'{contact,name}'),0)<2 or coalesce(request#>>'{contact,email}','') !~ '^[^@ ]+@[^@ ]+\.[^@ ]+$' or coalesce(request#>>'{contact,phone}','') !~ '^\+?92[0-9]{10}$' then raise exception 'Valid Pakistan delivery and contact details are required';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text||(request->>'checkoutId'),0));
 select * into prior from checkout_requests where customer_id=uid and checkout_id=request->>'checkoutId';
 if found then
  if prior.request_hash<>md5(request::text) then raise exception 'Checkout ID already used with different details';end if;
  select * into o from orders where id=prior.order_id;return public.order_receipt(o);
 end if;
 -- Lock each exact variant in deterministic order. A duplicate line is rejected below.
 perform 1 from inventory where data->>'product_id' in (select value->>'productId' from jsonb_array_elements(request->'items')) order by id for update;
 if coalesce(request->>'couponCode','')<>'' then
  select * into c from coupons where upper(data->>'code')=upper(trim(request->>'couponCode')) for update;
  if not found or c.data->>'active'<>'true' then raise exception 'Coupon unavailable';end if;
 end if;
 for cart_line in select value from jsonb_array_elements(request->'items') loop
  quantity=(cart_line->>'quantity')::integer;
  if quantity is null or quantity not between 1 and 1000 then raise exception 'Invalid quantity';end if;
  select * into p from products where id=(cart_line->>'productId')::uuid and data->>'status'='published' for share;
  if not found then raise exception 'Product is no longer available';end if;
  select * into v from inventory where data->>'product_id'=p.id::text and data->>'size'=cart_line->>'size' and data->>'colour'=cart_line->>'colour';
  if not found or (v.data->>'stock')::integer<quantity then raise exception 'Selected size or colour has insufficient stock';end if;
  if items @> jsonb_build_array(jsonb_build_object('variant_id',v.id)) then raise exception 'Combine duplicate variant quantities before checkout';end if;
  unit_price=coalesce((p.data->>'sale_price_minor')::bigint,(p.data->>'price_minor')::bigint);
  if unit_price is null or unit_price<0 then raise exception 'Product price unavailable';end if;
  subtotal=subtotal+unit_price*quantity;
  if c.id is not null and (jsonb_array_length(coalesce(c.data->'product_ids','[]'))=0 or c.data->'product_ids' @> jsonb_build_array(p.id::text)) and (jsonb_array_length(coalesce(c.data->'category_ids','[]'))=0 or c.data->'category_ids' @> jsonb_build_array(p.data->>'category')) then eligible=eligible+unit_price*quantity;end if;
  items=items||jsonb_build_array(jsonb_build_object('product_id',p.id,'variant_id',v.id,'sku',v.data->>'sku','name',p.data->>'name','size',v.data->>'size','colour',v.data->>'colour','quantity',quantity,'unit_price_minor',unit_price,'line_total_minor',unit_price*quantity));
 end loop;
 if c.id is not null then
  if (coalesce(c.data->>'starts_at','')<>'' and (c.data->>'starts_at')::date>current_date) or (coalesce(c.data->>'expires_at','')<>'' and (c.data->>'expires_at')::date<current_date) then raise exception 'Coupon is outside its validity period';end if;
  if subtotal<coalesce((c.data->>'minimum_minor')::bigint,0) or eligible=0 then raise exception 'Coupon eligibility not met';end if;
  if jsonb_array_length(coalesce(c.data->'customer_ids','[]'))>0 and not c.data->'customer_ids' @> jsonb_build_array(uid::text) then raise exception 'Customer not eligible for coupon';end if;
  if c.data ? 'usage_limit' and (select count(*) from coupon_redemptions where coupon_id=c.id)>=(c.data->>'usage_limit')::integer then raise exception 'Coupon usage limit reached';end if;
  discount=case c.data->>'type' when 'percentage' then floor(eligible*(c.data->>'value')::numeric/100)::bigint else (c.data->>'value')::bigint end;
  discount=least(eligible,discount,coalesce(nullif((c.data->>'maximum_minor')::bigint,0),discount));
 end if;
 select id,data into shipping_id,shipping from public.shipping where data->>'active'='true' and lower(data->>'city') in (lower(request#>>'{deliveryAddress,city}'),'*') order by (data->>'city'='*'),id limit 1 for share;
 if shipping is null or shipping->>'cod'<>'true' then raise exception 'Cash on Delivery is unavailable for this city';end if;
 delivery=case when coalesce((shipping->>'free_above_minor')::bigint,0)>0 and subtotal-discount>=(shipping->>'free_above_minor')::bigint then 0 else (shipping->>'charge_minor')::bigint end;
 if delivery is null or delivery<0 then raise exception 'Shipping price unavailable';end if;
 total=subtotal-discount+delivery;
 if request->>'quote_only'='true' then return jsonb_build_object('subtotalMinor',subtotal,'discountMinor',discount,'shippingMinor',delivery,'totalMinor',total);end if;
 if request ? 'expectedTotalMinor' and (request->>'expectedTotalMinor')::bigint<>total then raise exception 'Checkout pricing changed. Review current shipping and discounts before placing the order.';end if;
 if total<=0 or total>9007199254740991 then raise exception 'Invalid order total';end if;
 insert into orders(id,data) values(result_id,jsonb_build_object('number','AB-'||upper(substr(result_id::text,1,8)),'checkout_id',request->>'checkoutId','customer_id',uid,'customer_name',request#>>'{contact,name}','contact',request->'contact','delivery_address',request->'deliveryAddress','items',items,'subtotal_minor',subtotal,'discount_minor',discount,'shipping_minor',delivery,'total_minor',total,'shipping_id',shipping_id,'payment_method','cod','payment_status','unpaid','status','pending','stock_reserved',true,'stock_restored',false,'notes',left(request->>'notes',2000))) returning * into o;
 for cart_line in select value from jsonb_array_elements(items) loop
  update inventory set data=jsonb_set(data,'{stock}',to_jsonb((data->>'stock')::integer-(cart_line->>'quantity')::integer)),version=version+1 where id=(cart_line->>'variant_id')::uuid;
  insert into stock_adjustments(variant_id,delta,reason,actor) values((cart_line->>'variant_id')::uuid,-(cart_line->>'quantity')::integer,'Order '||o.id,uid);
 end loop;
 insert into customers(id,data) values(uid,jsonb_build_object('name',request#>>'{contact,name}','email',request#>>'{contact,email}','phone',request#>>'{contact,phone}','status','active','addresses',jsonb_build_array(request->'deliveryAddress'))) on conflict(id) do nothing;
 insert into payments(data) values(jsonb_build_object('order_id',o.id,'method','cod','amount_minor',total,'status','unpaid'));
 insert into order_status_history(order_id,next_status,actor) values(o.id,'pending',uid);
 insert into checkout_requests values(uid,request->>'checkoutId',md5(request::text),o.id);
 if c.id is not null then insert into coupon_redemptions(coupon_id,customer_id,order_id,discount_minor) values(c.id,uid,o.id,discount);end if;
 return public.order_receipt(o);
end;$$;
revoke all on function public.create_checkout(jsonb) from public;
grant execute on function public.create_checkout(jsonb) to authenticated;
create function public.quote_checkout(request jsonb) returns jsonb language sql security definer set search_path=public as $$
 select public.create_checkout(request||jsonb_build_object('quote_only',true,'checkoutId','quote-'||gen_random_uuid()));
$$;
revoke all on function public.quote_checkout(jsonb) from public;
grant execute on function public.quote_checkout(jsonb) to authenticated;
create function public.customer_order_updates(ids uuid[]) returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('orderId',id,'status',data->>'status','paymentStatus',data->>'payment_status','paymentVerified',data->>'payment_status' in ('paid','refunded'),'canCancel',data->>'status' in ('pending','confirmed'),'estimatedDeliveryAt',null,'updatedAt',updated_at,'verified',true)),'[]') from orders where id=any(ids) and data->>'customer_id'=auth.uid()::text;
$$;
revoke all on function public.customer_order_updates(uuid[]) from public;
grant execute on function public.customer_order_updates(uuid[]) to authenticated;
create function public.checkout_status(checkout_id text) returns jsonb language sql stable security definer set search_path=public as $$
 select public.order_receipt(o) from orders o join checkout_requests r on r.order_id=o.id where r.customer_id=auth.uid() and r.checkout_id=checkout_status.checkout_id;
$$;
revoke all on function public.checkout_status(text) from public;
grant execute on function public.checkout_status(text) to authenticated;
create function public.customer_cancel_order(order_id uuid,expected_updated_at timestamptz) returns jsonb language plpgsql security definer set search_path=public as $$
declare o orders;item jsonb;previous text;begin
 select * into o from orders where id=order_id and data->>'customer_id'=auth.uid()::text for update;
 if not found then raise exception 'Order not found';end if;
 if o.data->>'status'='cancelled' then return (public.customer_order_updates(array[order_id]))->0;end if;
 if o.updated_at<>expected_updated_at or o.data->>'status' not in ('pending','confirmed') then raise exception 'Order is no longer eligible for cancellation. Refresh your orders.';end if;
 previous=o.data->>'status';
 if o.data->>'stock_reserved'='true' and coalesce(o.data->>'stock_restored','false')<>'true' then
  perform 1 from inventory where id in (select (value->>'variant_id')::uuid from jsonb_array_elements(o.data->'items')) order by id for update;
  for item in select value from jsonb_array_elements(o.data->'items') loop
   update inventory set data=jsonb_set(data,'{stock}',to_jsonb((data->>'stock')::integer+(item->>'quantity')::integer)),version=version+1 where id=(item->>'variant_id')::uuid;
   if not found then raise exception 'Order variant unavailable';end if;
   insert into stock_adjustments(variant_id,delta,reason,actor) values((item->>'variant_id')::uuid,(item->>'quantity')::integer,'Customer cancelled order '||order_id,auth.uid());
  end loop;
 end if;
 update orders set data=data||jsonb_build_object('status','cancelled','stock_restored',true),version=version+1 where id=order_id;
 insert into order_status_history(order_id,previous_status,next_status,actor) values(order_id,previous,'cancelled',auth.uid());
 return (public.customer_order_updates(array[order_id]))->0;
end;$$;
revoke all on function public.customer_cancel_order(uuid,timestamptz) from public;
grant execute on function public.customer_cancel_order(uuid,timestamptz) to authenticated;
create function public.record_cod_received(order_id uuid,expected_version integer) returns void language plpgsql security definer set search_path=public as $$
declare o orders;begin
 if not public.can_manage('orders') then raise exception 'Forbidden';end if;
 select * into o from orders where id=order_id for update;
 if not found or o.version<>expected_version then raise exception 'Order changed. Refresh first.';end if;
 if o.data->>'payment_method'<>'cod' or o.data->>'status'<>'delivered' or o.data->>'payment_status'<>'unpaid' then raise exception 'Only delivered, unpaid COD orders can be marked received';end if;
 update orders set data=jsonb_set(data,'{payment_status}','"paid"'),version=version+1 where id=order_id;
 update payments set data=jsonb_set(data,'{status}','"paid"'),version=version+1 where data->>'order_id'=order_id::text and data->>'method'='cod' and data->>'status'='unpaid';
 if not found then raise exception 'Matching COD payment record is missing';end if;
end;$$;
revoke all on function public.record_cod_received(uuid,integer) from public;
grant execute on function public.record_cod_received(uuid,integer) to authenticated;
commit;
