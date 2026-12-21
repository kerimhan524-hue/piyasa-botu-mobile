-- FININTCORE AI sohbet kullanım sayacı (yalnızca kim, ne zaman; mesaj içeriği TUTULMAZ).
-- Supabase → SQL Editor'de bir kez çalıştırın.
create table if not exists public.chat_kullanim (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id    uuid not null references auth.users(id) on delete cascade
);

create index if not exists chat_kullanim_user_zaman
  on public.chat_kullanim (user_id, created_at desc);
create index if not exists chat_kullanim_zaman
  on public.chat_kullanim (created_at desc);

-- Güvenlik: tabloyu uygulamadaki kullanıcılar (anon/authenticated) hiç göremez,
-- yalnızca sunucu fonksiyonu (service_role) okur/yazar.
alter table public.chat_kullanim enable row level security;
revoke all on public.chat_kullanim from anon, authenticated;
grant select, insert, delete on public.chat_kullanim to service_role;
