-- ============================================================
-- SkyDrive — Public Share Policies
-- Run this in the Supabase SQL Editor AFTER supabase_setup.sql.
-- It is safe to re-run (uses DROP … IF EXISTS).
-- ============================================================

-- ──────────────────────────────────────────────────────────────
-- 1. Let visitors (anon and signed-in users) read metadata of
--    shared, non-trashed files
-- ──────────────────────────────────────────────────────────────

drop policy if exists "Anon can read shared file metadata" on public.files;
drop policy if exists "Public can read shared file metadata" on public.files;
create policy "Public can read shared file metadata" on public.files
  for select to anon, authenticated
  using (is_shared = true and is_trashed = false);

-- ──────────────────────────────────────────────────────────────
-- 2. Let visitors download storage objects for shared files
--    This is what makes the /share/[id] page work for any visitor.
-- ──────────────────────────────────────────────────────────────

drop policy if exists "Anon can download shared storage objects" on storage.objects;
drop policy if exists "Public can download shared storage objects" on storage.objects;
create policy "Public can download shared storage objects" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'files'
    and exists (
      select 1
      from public.files f
      where f.file_path = storage.objects.name
        and f.is_shared  = true
        and f.is_trashed = false
    )
  );
