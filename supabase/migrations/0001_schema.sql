-- 0001_schema.sql
-- Plotline Studio: tables, constraints and indexes. Run this first in Supabase > SQL Editor.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Users -----------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text,
  phone       text,
  role        text not null default 'client' check (role in ('client', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Lookups ---------------------------------------------------------------------
create table public.plot_sizes (
  id          uuid primary key default gen_random_uuid(),
  label       text not null unique,                       -- e.g. '30x40'
  width_ft    int  not null check (width_ft > 0),
  length_ft   int  not null check (length_ft > 0),
  area_sqft   int  generated always as (width_ft * length_ft) stored
);

create table public.project_types (
  id     uuid primary key default gen_random_uuid(),
  slug   text not null unique,
  label  text not null
);

create table public.categories (
  id     uuid primary key default gen_random_uuid(),
  slug   text not null unique,
  label  text not null
);

-- Client projects -------------------------------------------------------------
create table public.projects (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  name             text not null default 'My project',
  project_type_id  uuid not null references public.project_types (id),
  city             text not null check (char_length(trim(city)) > 0),
  pincode          text check (pincode is null or pincode ~ '^[0-9]{6}$'),
  plot_size_id     uuid not null references public.plot_sizes (id),
  floors           int  not null check (floors between 1 and 10),
  budget           numeric(14, 2) not null check (budget > 0),
  is_active        boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index projects_user_idx on public.projects (user_id);
create unique index projects_one_active_per_user on public.projects (user_id) where is_active;

-- Catalogue -------------------------------------------------------------------
-- Bundles are items with kind = 'bundle'; their parts are listed in bundle_items.
create table public.items (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  name             text not null,
  category_id      uuid not null references public.categories (id),
  kind             text not null check (kind in ('plan', 'package', 'consultation', 'bundle')),
  price            numeric(12, 2) not null check (price >= 0),
  area_sqft        int check (area_sqft is null or area_sqft > 0),
  bedrooms         int check (bedrooms is null or bedrooms >= 0),
  floors           int check (floors is null or floors between 1 and 10),
  description      text not null default '',
  image_url        text,
  gallery          text[] not null default '{}',
  slots_total      int not null default 10 check (slots_total >= 0),
  slots_available  int not null default 10 check (slots_available >= 0),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (slots_available <= slots_total)
);
create index items_category_idx on public.items (category_id);
create index items_active_idx on public.items (is_active);

create table public.item_suits_plot (
  item_id       uuid not null references public.items (id) on delete cascade,
  plot_size_id  uuid not null references public.plot_sizes (id) on delete cascade,
  primary key (item_id, plot_size_id)
);
create index item_suits_plot_plot_idx on public.item_suits_plot (plot_size_id);

create table public.item_suits_type (
  item_id          uuid not null references public.items (id) on delete cascade,
  project_type_id  uuid not null references public.project_types (id) on delete cascade,
  primary key (item_id, project_type_id)
);
create index item_suits_type_type_idx on public.item_suits_type (project_type_id);

create table public.bundle_items (
  bundle_id  uuid not null references public.items (id) on delete cascade,
  item_id    uuid not null references public.items (id) on delete restrict,
  primary key (bundle_id, item_id),
  check (bundle_id <> item_id)
);

create table public.portfolio_projects (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title         text not null,
  location      text not null,
  area_sqft     int check (area_sqft is null or area_sqft > 0),
  year          int check (year is null or year between 1990 and 2100),
  description   text not null default '',
  cover_image   text,
  gallery       text[] not null default '{}',
  before_image  text,
  after_image   text,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Cart and orders -------------------------------------------------------------
create table public.cart_items (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  item_id          uuid not null references public.items (id) on delete cascade,
  quantity         int  not null default 1 check (quantity between 1 and 10),
  site_visit_date  date,
  created_at       timestamptz not null default now(),
  unique (user_id, item_id)
);
create index cart_items_user_idx on public.cart_items (user_id);

create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  ref             text not null unique
                    default ('PL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  user_id         uuid not null references public.profiles (id) on delete restrict,
  total           numeric(12, 2) not null default 0 check (total >= 0),
  status          text not null default 'confirmed'
                    check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  payment_status  text not null default 'paid' check (payment_status in ('paid', 'failed')),
  full_name       text not null,
  phone           text,
  city            text not null,
  pincode         text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id);

create table public.order_items (
  id                 uuid primary key default gen_random_uuid(),
  order_id           uuid not null references public.orders (id) on delete cascade,
  item_id            uuid not null references public.items (id) on delete restrict,
  item_name          text not null,
  price_at_purchase  numeric(12, 2) not null check (price_at_purchase >= 0),
  quantity           int not null default 1 check (quantity > 0),
  site_visit_date    date,
  site_visit_fee     numeric(12, 2) not null default 0 check (site_visit_fee >= 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_item_idx on public.order_items (item_id);

-- Reviews ---------------------------------------------------------------------
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  item_id     uuid not null references public.items (id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  body        text not null check (char_length(trim(body)) between 1 and 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, item_id)
);
create index reviews_item_idx on public.reviews (item_id);

create table public.review_summaries (
  item_id                    uuid primary key references public.items (id) on delete cascade,
  summary_text               text not null,
  tags                       text[] not null default '{}',
  review_count_at_generation int  not null check (review_count_at_generation >= 0),
  generated_at               timestamptz not null default now()
);

-- Contact form ----------------------------------------------------------------
create table public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) > 0),
  email       text not null,
  phone       text,
  message     text not null check (char_length(trim(message)) between 5 and 2000),
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);

-- updated_at triggers ---------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles', 'projects', 'items', 'portfolio_projects', 'orders', 'reviews'] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
