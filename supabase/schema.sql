-- DMMMS Supabase Schema
-- Run this in Supabase SQL Editor

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Users table (mirrors Firebase Auth)
create table if not exists public.users (
  id            text primary key,  -- Firebase Auth UID
  name          text,
  email         text unique,
  photo_url     text,
  role          text default 'owner',
  created_at    timestamptz default now()
);

-- Companies table
create table if not exists public.companies (
  id            uuid primary key default uuid_generate_v4(),
  owner_id      text references public.users(id),
  name          text not null,
  industry      text,
  logo_url      text,
  email         text,
  phone         text,
  website       text,
  address       text,
  country       text,
  description   text,
  created_at    timestamptz default now()
);

-- User companies (many-to-many)
create table if not exists public.user_companies (
  user_id       text references public.users(id),
  company_id    uuid references public.companies(id),
  active        boolean default false,
  primary key (user_id, company_id)
);

-- Social accounts (no tokens)
create table if not exists public.social_accounts (
  id            text primary key,  -- {companyId}_{platform}_{pageId}
  company_id    uuid references public.companies(id),
  user_id       text references public.users(id),
  platform      text not null,
  page_id       text,
  page_name     text,
  status        text default 'disconnected',
  connected_at  timestamptz default now(),
  updated_at    timestamptz default now()
);

-- Social tokens (server-only, encrypted)
create table if not exists public.social_tokens (
  id                      text primary key,
  company_id              uuid references public.companies(id),
  platform                text not null,
  access_token_encrypted  text,
  updated_at              timestamptz default now()
);

-- Scheduled posts
create table if not exists public.scheduled_posts (
  id               uuid primary key default uuid_generate_v4(),
  user_id          text references public.users(id),
  company_id       uuid references public.companies(id),
  social_account_id text,
  platform         text,
  message          text,
  image_url        text,
  video_url        text,
  scheduled_at     timestamptz not null,
  status           text default 'pending',
  platform_post_id text,
  error            text,
  attempts         int default 0,
  created_at       timestamptz default now()
);

-- Notifications
create table if not exists public.notifications (
  id          uuid primary key default uuid_generate_v4(),
  company_id  uuid references public.companies(id),
  type        text,
  title       text,
  message     text,
  link        text,
  read        boolean default false,
  created_at  timestamptz default now()
);

-- OAuth states (CSRF)
create table if not exists public.oauth_states (
  state       text primary key,
  company_id  uuid,
  user_id     text,
  platform    text,
  expires_at  timestamptz,
  created_at  timestamptz default now()
);

-- WhatsApp rules
create table if not exists public.whatsapp_rules (
  id          uuid primary key default uuid_generate_v4(),
  company_id  uuid references public.companies(id),
  keyword     text,
  reply_text  text,
  rule_type   text default 'keyword_reply',
  is_active   boolean default true,
  created_at  timestamptz default now()
);

-- Row Level Security
alter table public.users          enable row level security;
alter table public.companies      enable row level security;
alter table public.social_accounts enable row level security;
alter table public.scheduled_posts enable row level security;
alter table public.notifications   enable row level security;
alter table public.whatsapp_rules  enable row level security;

-- RLS Policies (service role bypasses all)
create policy "Users can read own data" on public.users
  for select using (auth.uid()::text = id);

create policy "Companies readable by owner" on public.companies
  for all using (owner_id = auth.uid()::text);

create policy "Social accounts by company" on public.social_accounts
  for all using (
    company_id in (select id from public.companies where owner_id = auth.uid()::text)
  );

create policy "Posts by company" on public.scheduled_posts
  for all using (
    company_id in (select id from public.companies where owner_id = auth.uid()::text)
  );

create policy "Notifications by company" on public.notifications
  for all using (
    company_id in (select id from public.companies where owner_id = auth.uid()::text)
  );

create policy "WhatsApp rules by company" on public.whatsapp_rules
  for all using (
    company_id in (select id from public.companies where owner_id = auth.uid()::text)
  );

-- -- WhatsApp order-link tracking (added 2026-12-03, see migrate-01-whatsapp.sql) --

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
