-- Bolo prototype schema (TECH_SPEC.md section 7)

create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (char_length(code) = 6),
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  sender_id text not null,
  text text not null check (char_length(text) between 1 and 2000),
  language text not null check (language in ('hinglish','hi','en','ta')),
  tone text not null check (tone in ('neutral','warm','playful','serious','urgent','apologetic')),
  audio_path text,
  duration_ms int not null default 0,
  word_timings jsonb,
  avg_confidence real not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists messages_room_created on messages (room_id, created_at);

alter table rooms enable row level security;
alter table messages enable row level security;

-- Prototype room-code access policies (replace with signed room tokens for production)
create policy "Anyone can create or lookup a room by code"
  on rooms for all
  using (true)
  with check (true);

create policy "Room members can read and insert messages"
  on messages for all
  using (true)
  with check (true);

-- Enable realtime on messages
alter publication supabase_realtime add table messages;

-- Private audio bucket
insert into storage.buckets (id, name, public)
values ('audio', 'audio', false)
on conflict (id) do nothing;
