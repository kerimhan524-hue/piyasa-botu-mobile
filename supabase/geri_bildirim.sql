-- FININT geri bildirim tablosu. Supabase > SQL Editor içinde bir kez çalıştırılır.
create table if not exists public.geri_bildirim (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tur        text not null check (tur in ('hata', 'fikir', 'diger')),
  mesaj      text not null check (char_length(mesaj) between 5 and 1000),
  surum      text check (char_length(surum) <= 40),
  sekme      text check (char_length(sekme) <= 20)
);

alter table public.geri_bildirim enable row level security;

-- Yeni Supabase projelerinde public tablolarına otomatik izin verilmeyebilir; yalnızca EKLEME izni verilir.
grant insert on public.geri_bildirim to authenticated;

-- Giriş yapmış kullanıcı yalnızca kendi adına kayıt ekleyebilir. Okuma/silme/güncelleme izni yok:
-- kayıtları yalnızca sen, Supabase panelindeki Table Editor'dan görürsün.
drop policy if exists "giris yapanlar kendi adina ekler" on public.geri_bildirim;
create policy "giris yapanlar kendi adina ekler"
  on public.geri_bildirim for insert to authenticated
  with check (user_id = auth.uid());
