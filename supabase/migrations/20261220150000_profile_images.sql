-- ============================================================================
-- D185 · A photo for the person, a logo for the business
-- ============================================================================
--
-- The sidebar shows who is signed in and whose business this is. Both can now
-- carry an image the client uploads: a profile photo on the account card at
-- the foot of the sidebar, and a logo on the workspace card at its head.
--
-- Additive only, per the migration-safety gate: one bucket, two nullable
-- columns, nothing renamed or dropped.
--
-- ----------------------------------------------------------------------------
-- The bucket is private, like the other two (video_pipeline.sql)
-- ----------------------------------------------------------------------------
--
-- A logo is close to public and a profile photo is not. One private bucket
-- covers both, and the reasoning is the video pipeline's: reads are signed
-- URLs minted server-side, writes go through a server action that has
-- already checked who is asking, and so `storage.objects` needs no policy at
-- all. The service role bypasses RLS; no other role reaches an object.
--
-- 2 MiB is a generous logo and a phone photo after the browser's own JPEG
-- encoding. Three image types: SVG is left out on purpose, because an SVG is
-- a document that can carry script, and this bucket's whole job is to hold
-- things we put in front of the signed-in user.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-images',
  'profile-images',
  false,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

-- `avatars/<user_id>/<uuid>.<ext>`. Null is "no photo": the card shows the
-- initials it always has.
alter table public.profiles
  add column if not exists avatar_path text;

comment on column public.profiles.avatar_path is
  'D185. Object path in the private profile-images bucket, or null for none. Written only by the server action, which checks the signed-in user first.';

-- `logos/<workspace_id>/<uuid>.<ext>`. Null is "no logo": the card shows the
-- business's initials.
alter table public.workspaces
  add column if not exists logo_path text;

comment on column public.workspaces.logo_path is
  'D185. Object path in the private profile-images bucket, or null for none. Written only by the server action, and only for the workspace owner.';
