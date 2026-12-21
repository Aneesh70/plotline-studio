-- 0002_functions.sql
-- Helper functions, sign-up trigger and the transactional checkout. Run second.

-- Admin check used by row level security policies ------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- Every new auth user gets a client profile. The role is never read from user input.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only an admin can change a role. SQL editor and the service role (no auth.uid()) can.
create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'ROLE_CHANGE_FORBIDDEN';
  end if;
  return new;
end $$;

create trigger protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- Keep exactly one active project per user: activating one deactivates the others.
create or replace function public.single_active_project()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_active then
    update public.projects set is_active = false
     where user_id = new.user_id and id <> new.id and is_active;
  end if;
  return new;
end $$;

create trigger single_active
  before insert or update of is_active on public.projects
  for each row execute function public.single_active_project();

-- Checkout --------------------------------------------------------------------
-- Runs as one transaction. Any exception rolls everything back, so slots never drop
-- for a failed order. Prices come from the items table, never from the client.
-- Errors: NOT_AUTHENTICATED, EMPTY_CART, INVALID_DETAILS, ITEM_UNAVAILABLE,
--         SOLD_OUT, INVALID_VISIT_DATE.
create or replace function public.place_order(
  p_full_name text,
  p_phone     text,
  p_city      text,
  p_pincode   text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid       uuid := auth.uid();
  v_order_id  uuid;
  v_total     numeric(12, 2) := 0;
  v_fee       numeric(12, 2);
  v_count     int;
  r           record;
  c           record;
  v_item      public.items%rowtype;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select count(*) into v_count from public.cart_items where user_id = v_uid;
  if v_count = 0 then
    raise exception 'EMPTY_CART';
  end if;

  if coalesce(trim(p_full_name), '') = '' or coalesce(trim(p_city), '') = '' then
    raise exception 'INVALID_DETAILS';
  end if;

  insert into public.orders (user_id, total, status, payment_status, full_name, phone, city, pincode)
  values (v_uid, 0, 'confirmed', 'paid', trim(p_full_name), nullif(trim(p_phone), ''), trim(p_city), nullif(trim(p_pincode), ''))
  returning id into v_order_id;

  for r in
    select * from public.cart_items where user_id = v_uid order by created_at, id
  loop
    select * into v_item from public.items where id = r.item_id for update;
    if not found or not v_item.is_active then
      raise exception 'ITEM_UNAVAILABLE';
    end if;

    if v_item.slots_available < r.quantity then
      raise exception 'SOLD_OUT: %', v_item.name;
    end if;
    update public.items
       set slots_available = slots_available - r.quantity
     where id = v_item.id;

    -- A bundle also uses one slot of each item it contains.
    if v_item.kind = 'bundle' then
      for c in
        select i.id, i.name, i.slots_available
          from public.bundle_items b
          join public.items i on i.id = b.item_id
         where b.bundle_id = v_item.id
         order by i.id
           for update of i
      loop
        if c.slots_available < r.quantity then
          raise exception 'SOLD_OUT: %', c.name;
        end if;
        update public.items
           set slots_available = slots_available - r.quantity
         where id = c.id;
      end loop;
    end if;

    v_fee := 0;
    if r.site_visit_date is not null then
      if r.site_visit_date < current_date or r.site_visit_date > current_date + 90 then
        raise exception 'INVALID_VISIT_DATE';
      end if;
      v_fee := 999;
    end if;

    insert into public.order_items
      (order_id, item_id, item_name, price_at_purchase, quantity, site_visit_date, site_visit_fee)
    values
      (v_order_id, v_item.id, v_item.name, v_item.price, r.quantity, r.site_visit_date, v_fee);

    v_total := v_total + (v_item.price * r.quantity) + v_fee;
  end loop;

  update public.orders set total = v_total where id = v_order_id;
  delete from public.cart_items where user_id = v_uid;

  return v_order_id;
end $$;

revoke all on function public.place_order(text, text, text, text) from public, anon;
grant execute on function public.place_order(text, text, text, text) to authenticated;
