-- ============================================================================
-- THAILOOK ACCESSORIES 88 — Complete E-Commerce & Admin Database Schema
-- Target: Supabase (PostgreSQL + Storage + RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. STAFF / ADMIN USERS (Super Admin & Staff roles)
-- ----------------------------------------------------------------------------
create table if not exists public.staff_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'admin' check (role in ('super_admin', 'admin', 'staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.staff_users
    where id = auth.uid() and is_active = true
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES & SUB-CATEGORIES (6 Core Categories)
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  image_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sub_categories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  slug text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (category_id, slug)
);

-- ----------------------------------------------------------------------------
-- 3. FILTER OPTIONS
-- ----------------------------------------------------------------------------
create table if not exists public.filter_options (
  id uuid primary key default gen_random_uuid(),
  filter_type text not null check (
    filter_type in ('brand', 'product_type', 'bike_model', 'gender', 'riding_style', 'colour_design')
  ),
  value text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (filter_type, value)
);

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  brand text not null,
  sku text not null unique,
  category_id uuid references public.categories(id) on delete set null,
  sub_category_id uuid references public.sub_categories(id) on delete set null,
  product_type text,
  price numeric(10, 2) not null check (price >= 0),
  old_price numeric(10, 2) check (old_price is null or old_price >= 0),
  stock int not null default 0 check (stock >= 0),
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  sales_count int not null default 0 check (sales_count >= 0),
  images text[] not null default '{}',
  short_description text,
  detailed_description text,
  features text[] not null default '{}',
  specifications jsonb not null default '[]'::jsonb,
  material_build text,
  compatible_brands text[] not null default '{}',
  compatible_models text[] not null default '{}',
  year_compatibility text,
  installation_info text,
  box_contents text,
  warranty text,
  gender text,
  riding_style text,
  colour_design text,
  is_featured boolean not null default false,
  is_new_arrival boolean not null default false,
  is_best_seller boolean not null default false,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. PRODUCT REVIEWS
-- ----------------------------------------------------------------------------
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  customer_name text not null,
  rating int not null check (rating between 1 and 5),
  comment text not null,
  is_approved boolean not null default true,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. PROMOTIONS (Campaigns targeting multiple products)
-- ----------------------------------------------------------------------------
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  banner_url text,
  discount_type text not null default 'percentage' check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(10, 2) not null check (discount_value >= 0),
  product_ids uuid[] not null default '{}',
  start_date timestamptz not null,
  end_date timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);

-- ----------------------------------------------------------------------------
-- 7. INVENTORY STOCK MOVEMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  product_name text not null,
  change_qty int not null,
  previous_stock int not null,
  new_stock int not null,
  reason text not null,
  actor_email text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 8. CUSTOMERS & ORDERS
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  address text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  shipping_address text not null,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(10, 2) not null default 0,
  shipping_fee numeric(10, 2) not null default 0,
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  payment_method text not null default 'WhatsApp / Bank Transfer',
  order_status text not null default 'Pending' check (
    order_status in ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled')
  ),
  payment_status text not null default 'Pending' check (
    payment_status in ('Pending', 'Paid', 'Failed', 'Refunded')
  ),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 9. ENQUIRIES
-- ----------------------------------------------------------------------------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  topic text not null,
  motorcycle_model text,
  message text not null,
  product_id uuid references public.products(id) on delete set null,
  status text not null default 'New' check (status in ('New', 'Contacted', 'In Progress', 'Resolved')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 10. SITE CONTENT & ADMIN ACTIVITY LOGS
-- ----------------------------------------------------------------------------
create table if not exists public.site_content (
  id text primary key default 'main',
  store_name text not null default 'THAILOOK ACCESSORIES 88',
  home_banners jsonb not null default '[]'::jsonb,
  promo_banners jsonb not null default '[]'::jsonb,
  featured_product_ids uuid[] not null default '{}',
  about_us text,
  contact_phone text,
  whatsapp_number text,
  contact_email text,
  address text,
  business_hours text,
  map_link text,
  social_links jsonb not null default '{}'::jsonb,
  footer_note text,
  payment_gateway_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  action text not null,
  entity_type text not null,
  details text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.staff_users enable row level security;
alter table public.categories enable row level security;
alter table public.sub_categories enable row level security;
alter table public.filter_options enable row level security;
alter table public.products enable row level security;
alter table public.product_reviews enable row level security;
alter table public.promotions enable row level security;
alter table public.stock_movements enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.enquiries enable row level security;
alter table public.site_content enable row level security;
alter table public.activity_logs enable row level security;

create policy "Staff view staff" on public.staff_users for select using (auth.uid() = id or public.is_staff());
create policy "Staff manage staff" on public.staff_users for all using (public.is_staff()) with check (public.is_staff());

create policy "Public read active categories" on public.categories for select using (is_active = true or public.is_staff());
create policy "Staff manage categories" on public.categories for all using (public.is_staff()) with check (public.is_staff());

create policy "Public read active subcategories" on public.sub_categories for select using (is_active = true or public.is_staff());
create policy "Staff manage subcategories" on public.sub_categories for all using (public.is_staff()) with check (public.is_staff());

create policy "Public read filter options" on public.filter_options for select using (is_active = true or public.is_staff());
create policy "Staff manage filter options" on public.filter_options for all using (public.is_staff()) with check (public.is_staff());

create policy "Public read visible products" on public.products for select using (is_visible = true or public.is_staff());
create policy "Staff manage products" on public.products for all using (public.is_staff()) with check (public.is_staff());

create policy "Public read approved reviews" on public.product_reviews for select using (is_approved = true or public.is_staff());
create policy "Public submit reviews" on public.product_reviews for insert with check (true);
create policy "Staff manage reviews" on public.product_reviews for all using (public.is_staff()) with check (public.is_staff());

create policy "Public read active promotions" on public.promotions for select using (is_active = true or public.is_staff());
create policy "Staff manage promotions" on public.promotions for all using (public.is_staff()) with check (public.is_staff());

create policy "Staff manage stock movements" on public.stock_movements for all using (public.is_staff()) with check (public.is_staff());

create policy "Public create customers" on public.customers for insert with check (true);
create policy "Staff manage customers" on public.customers for select using (public.is_staff());
create policy "Staff update customers" on public.customers for update using (public.is_staff()) with check (public.is_staff());

create policy "Public create orders" on public.orders for insert with check (true);
create policy "Staff manage orders" on public.orders for select using (public.is_staff());
create policy "Staff update orders" on public.orders for update using (public.is_staff()) with check (public.is_staff());
create policy "Staff delete orders" on public.orders for delete using (public.is_staff());

create policy "Public create enquiries" on public.enquiries for insert with check (true);
create policy "Staff manage enquiries" on public.enquiries for select using (public.is_staff());
create policy "Staff update enquiries" on public.enquiries for update using (public.is_staff()) with check (public.is_staff());
create policy "Staff delete enquiries" on public.enquiries for delete using (public.is_staff());

create policy "Public read site content" on public.site_content for select using (true);
create policy "Staff manage site content" on public.site_content for all using (public.is_staff()) with check (public.is_staff());

create policy "Staff manage activity logs" on public.activity_logs for all using (public.is_staff()) with check (public.is_staff());

-- Storage bucket for product, category, and banner images
insert into storage.buckets (id, name, public)
values ('store-media', 'store-media', true)
on conflict (id) do nothing;

create policy "Public read store media" on storage.objects
  for select using (bucket_id = 'store-media');
create policy "Staff upload store media" on storage.objects
  for insert with check (bucket_id = 'store-media' and public.is_staff());
create policy "Staff update store media" on storage.objects
  for update using (bucket_id = 'store-media' and public.is_staff());
create policy "Staff delete store media" on storage.objects
  for delete using (bucket_id = 'store-media' and public.is_staff());
