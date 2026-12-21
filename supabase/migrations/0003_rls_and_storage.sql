-- 0003_rls_and_storage.sql
-- Row level security and the image bucket. Run third.
-- The app also checks permissions in server code. These rules are the second layer.

-- Public read, admin write ------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'plot_sizes', 'project_types', 'categories', 'item_suits_plot', 'item_suits_type',
    'bundle_items', 'review_summaries'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "public read" on public.%I for select using (true)', t);
    execute format(
      'create policy "admin write" on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Items and portfolio: the public sees active rows, admins see everything ---------
alter table public.items enable row level security;
create policy "public read active" on public.items
  for select using (is_active or public.is_admin());
create policy "admin write" on public.items
  for all using (public.is_admin()) with check (public.is_admin());

alter table public.portfolio_projects enable row level security;
create policy "public read active" on public.portfolio_projects
  for select using (is_active or public.is_admin());
create policy "admin write" on public.portfolio_projects
  for all using (public.is_admin()) with check (public.is_admin());

-- Profiles --------------------------------------------------------------------
alter table public.profiles enable row level security;
create policy "read own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "update own or admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
-- No insert policy: profiles are created by the sign-up trigger only.

-- Client projects -------------------------------------------------------------
alter table public.projects enable row level security;
create policy "own projects" on public.projects
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "admin read projects" on public.projects
  for select using (public.is_admin());

-- Cart ------------------------------------------------------------------------
alter table public.cart_items enable row level security;
create policy "own cart" on public.cart_items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Orders: clients read their own, only place_order() creates them -----------------
alter table public.orders enable row level security;
create policy "read own or admin" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
create policy "admin update" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

alter table public.order_items enable row level security;
create policy "read own or admin" on public.order_items
  for select using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  );

-- Reviews: anyone can read, only clients who paid for the item can write -----------
alter table public.reviews enable row level security;
create policy "public read" on public.reviews
  for select using (true);
create policy "insert if booked" on public.reviews
  for insert with check (
    user_id = auth.uid()
    and exists (
      select 1
        from public.order_items oi
        join public.orders o on o.id = oi.order_id
       where o.user_id = auth.uid()
         and o.payment_status = 'paid'
         and oi.item_id = reviews.item_id
    )
  );
create policy "update own" on public.reviews
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own or admin" on public.reviews
  for delete using (user_id = auth.uid() or public.is_admin());

-- Contact form: anyone can send, only admins can read -----------------------------
alter table public.contact_messages enable row level security;
create policy "anyone can send" on public.contact_messages
  for insert to anon, authenticated
  with check (
    char_length(trim(name)) > 0
    and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and char_length(trim(message)) between 5 and 2000
  );
create policy "admin read" on public.contact_messages
  for select using (public.is_admin());
create policy "admin update" on public.contact_messages
  for update using (public.is_admin()) with check (public.is_admin());

-- Image storage ---------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('item-images', 'item-images', true)
on conflict (id) do nothing;

create policy "item images public read" on storage.objects
  for select using (bucket_id = 'item-images');
create policy "item images admin write" on storage.objects
  for all using (bucket_id = 'item-images' and public.is_admin())
  with check (bucket_id = 'item-images' and public.is_admin());
