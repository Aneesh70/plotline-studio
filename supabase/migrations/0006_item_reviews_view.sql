-- 0006_item_reviews_view.sql
-- Lets the public see who wrote a review (first name only) without opening up the profiles table.
-- Run this in Supabase > SQL Editor. It only creates a view and grants read access to it.

create or replace view public.item_reviews as
select
  r.id,
  r.item_id,
  r.user_id,
  r.rating,
  r.body,
  r.created_at,
  coalesce(nullif(split_part(trim(p.full_name), ' ', 1), ''), 'A client') as reviewer
from public.reviews r
join public.profiles p on p.id = r.user_id;

grant select on public.item_reviews to anon, authenticated, service_role;
