-- Migration 01 — WhatsApp order-link tracking (SMARTMARK on Supabase)
-- Run this in the Supabase SQL Editor.

-- 1) Companies: WhatsApp business number (digits only, e.g. 94771234567)
alter table public.companies
  add column if not exists whatsapp_number text;

-- 2) Users: active company pointer
alter table public.users
  add column if not exists active_company_id uuid references public.companies(id);

-- 3) user_companies: role
alter table public.user_companies
  add column if not exists role text default 'owner';

-- 4) scheduled_posts: tracking code + draft support
alter table public.scheduled_posts
  add column if not exists tracking_code text,
  add column if not exists error text;

-- 5) Link clicks (the "Order on WhatsApp" short link /t/:code)
create table if not exists public.post_clicks (
  id             bigint generated always as identity primary key,
  company_id     uuid references public.companies(id) on delete cascade,
  post_id        uuid references public.scheduled_posts(id) on delete set null,
  tracking_code  text,
  user_agent     text,
  ip             text,
  referrer       text,
  clicked_at     timestamptz default now()
);
create index if not exists post_clicks_company_idx on public.post_clicks(company_id);
create index if not exists post_clicks_post_idx    on public.post_clicks(post_id);
create index if not exists post_clicks_code_idx    on public.post_clicks(tracking_code);

-- 6) WhatsApp leads (inbound customers, attributed to a post by code)
create table if not exists public.leads (
  id             bigint generated always as identity primary key,
  company_id     uuid references public.companies(id) on delete cascade,
  post_id        uuid references public.scheduled_posts(id) on delete set null,
  tracking_code  text,
  phone          text not null,
  name           text,
  status         text default 'new',           -- new | contacted | won | lost
  value_lkr      numeric default 0,
  last_message   text,
  last_message_at timestamptz,
  created_at     timestamptz default now()
);
create index if not exists leads_company_idx on public.leads(company_id);
create index if not exists leads_phone_idx   on public.leads(company_id, phone);

-- 7) unique tracking code per company
create unique index if not exists scheduled_posts_company_code_uk
  on public.scheduled_posts(company_id, tracking_code);

-- 8) companies: SMARTMARK profile fields
alter table public.companies
  add column if not exists city         text,
  add column if not exists brand_voice  text,
  add column if not exists languages    text,
  add column if not exists products     text,
  add column if not exists audience     text;
