-- DDK Business: schéma initial Supabase.
-- À exécuter dans SQL Editor après création du projet.
-- RLS est activé; les politiques d'accès seront ajoutées dans l'étape backend.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  country_code text,
  preferred_language text not null default 'fr' check (preferred_language in ('fr','en')),
  created_at timestamptz not null default now()
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code in ('starter','business','vip')),
  name text not null,
  monthly_price numeric(10,2) not null check (monthly_price >= 0),
  currency text not null default 'USD',
  active boolean not null default true
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  title_fr text not null,
  title_en text not null,
  description_fr text,
  description_en text,
  required_plan text not null default 'starter' check (required_plan in ('starter','business','vip')),
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title_fr text not null,
  title_en text not null,
  content_fr text,
  content_en text,
  media_path text,
  position integer not null default 0
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title_fr text not null,
  title_en text not null,
  description_fr text not null,
  description_en text not null,
  country_code text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  status text not null default 'pending' check (status in ('pending','active','past_due','cancelled','expired')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  provider text,
  provider_reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id),
  amount numeric(10,2) not null check (amount >= 0),
  currency text not null,
  status text not null default 'pending' check (status in ('pending','succeeded','failed','refunded')),
  provider text not null,
  provider_reference text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.opportunities enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;

-- Aucune politique publique permissive n'est ajoutée volontairement.
-- Ajouter des politiques minimales et testées avant d'exposer l'application.
insert into public.plans (code, name, monthly_price, currency)
values ('starter','Starter',3,'USD'),('business','Business',5,'USD'),('vip','VIP',10,'USD')
on conflict (code) do nothing;
