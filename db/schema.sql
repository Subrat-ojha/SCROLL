-- SCROLL schema
create extension if not exists pgcrypto;

create table if not exists facts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  category text not null,
  title text not null,
  summary text not null,
  detail text,
  example text,
  sources jsonb not null default '[]'::jsonb,
  wiki_title text,
  status text not null default 'published',
  created_at timestamptz not null default now()
);

create index if not exists facts_feed_idx
  on facts (status, category, created_at desc, id desc);

alter table facts add column if not exists example text;

create unique index if not exists facts_wiki_title_unique_idx
  on facts (wiki_title) where wiki_title is not null;

create table if not exists reads (
  device_id text not null,
  fact_id uuid not null references facts(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (device_id, fact_id)
);

create index if not exists reads_device_idx on reads (device_id);

create table if not exists bookmarks (
  device_id text not null,
  fact_id uuid not null references facts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (device_id, fact_id)
);

create index if not exists bookmarks_device_idx
  on bookmarks (device_id, created_at desc);
