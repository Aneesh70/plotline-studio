-- 0004_grants.sql
-- Table privileges for the API roles. This Supabase project does not grant them
-- automatically, so each role gets only what it needs. Row level security (0003)
-- then decides which rows each role can actually see or change. Run fourth.

grant usage on schema public to anon, authenticated, service_role;

-- The server (service role) can do everything. It bypasses row level security.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- The public site (not logged in) can read the catalogue and send the contact form.
grant select on
  public.plot_sizes, public.project_types, public.categories,
  public.items, public.item_suits_plot, public.item_suits_type, public.bundle_items,
  public.portfolio_projects, public.reviews, public.review_summaries
to anon;
grant insert on public.contact_messages to anon;

-- Logged-in users: the same reads, plus their own data. RLS limits them to their own rows.
grant select on
  public.plot_sizes, public.project_types, public.categories,
  public.items, public.item_suits_plot, public.item_suits_type, public.bundle_items,
  public.portfolio_projects, public.reviews, public.review_summaries
to authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.cart_items to authenticated;
grant select, update on public.orders to authenticated;          -- update is admin only via RLS
grant select on public.order_items to authenticated;
grant insert, update, delete on public.reviews to authenticated;
grant select, insert, update on public.contact_messages to authenticated;  -- read and update are admin only via RLS

-- Admin writes to the catalogue go through the logged-in admin, so they need write
-- privileges too. RLS (is_admin) blocks everyone else.
grant insert, update, delete on
  public.items, public.item_suits_plot, public.item_suits_type, public.bundle_items,
  public.portfolio_projects, public.plot_sizes, public.project_types, public.categories,
  public.review_summaries
to authenticated;

-- The admin check is called inside RLS policies, so every role needs to run it.
grant execute on function public.is_admin() to anon, authenticated;
