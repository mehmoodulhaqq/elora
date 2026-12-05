
/*
  ============================================================
  ELORA — SUPABASE STORAGE SETUP
  ============================================================

  Requires:
    - Initial Database Schema
    - private.is_conversation_member(uuid)
    - private.can_view_story(uuid)

  Compatible with:
    - File #25 — Storage TypeScript utilities
    - uploadUserFile() using upsert: false
    - createSignedStorageUrl()
    - removeStoredFiles()

  Expected object path:
    <auth-user-uuid>/<generated-uuid>.<extension>

  All five buckets remain private.
*/


/* ============================================================
   1. CREATE FIVE PRIVATE BUCKETS
   ============================================================ */

insert into storage.buckets (id, name, public)
values
  ('avatars', 'avatars', false),
  ('banners', 'banners', false),
  ('chat-attachments', 'chat-attachments', false),
  ('story-media', 'story-media', false),
  ('chat-wallpapers', 'chat-wallpapers', false)
on conflict (id) do update
set
  name = excluded.name,
  public = false;


/* ============================================================
   2. REMOVE PREVIOUS ELORA STORAGE POLICIES
   ============================================================ */

/* Policies from the previous revised version. */

drop policy if exists "Elora users upload their own storage files"
  on storage.objects;

drop policy if exists "Elora users update their own storage files"
  on storage.objects;

drop policy if exists "Elora users delete their own storage files"
  on storage.objects;

drop policy if exists "Elora authenticated users read profile images"
  on storage.objects;

drop policy if exists "Elora conversation members read chat attachments"
  on storage.objects;

drop policy if exists "Elora viewers read permitted story media"
  on storage.objects;

drop policy if exists "Elora users read their own chat attachments"
  on storage.objects;

drop policy if exists "Elora users read their own story media"
  on storage.objects;

drop policy if exists "Elora users read their own chat wallpapers"
  on storage.objects;


/* Policies from the earlier draft. */

drop policy if exists "Users can upload their own files"
  on storage.objects;

drop policy if exists "Users can update their own files"
  on storage.objects;

drop policy if exists "Users can delete their own files"
  on storage.objects;

drop policy if exists "Authenticated users can view avatars and banners"
  on storage.objects;

drop policy if exists "Conversation members can view chat attachments"
  on storage.objects;

drop policy if exists "Users can view their own chat attachments"
  on storage.objects;

drop policy if exists "Users can view their own story media"
  on storage.objects;

drop policy if exists "Users can view permitted story media"
  on storage.objects;

drop policy if exists "Users can view their own wallpapers"
  on storage.objects;


/* ============================================================
   3. UPLOAD POLICY

   Users can upload only inside their own top-level UUID folder.

   File #25 uses upsert: false, so INSERT permission is sufficient
   for the upload operation.
   ============================================================ */

create policy "Elora users upload their own storage files"
on storage.objects
for insert
to authenticated
with check (
  bucket_id in (
    'avatars',
    'banners',
    'chat-attachments',
    'story-media',
    'chat-wallpapers'
  )
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


/* ============================================================
   4. DELETE POLICY

   Users can delete only objects inside their own UUID folder.
   ============================================================ */

create policy "Elora users delete their own storage files"
on storage.objects
for delete
to authenticated
using (
  bucket_id in (
    'avatars',
    'banners',
    'chat-attachments',
    'story-media',
    'chat-wallpapers'
  )
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


/* ============================================================
   5. PROFILE IMAGE READ ACCESS

   Authenticated users can read avatars and banners.
   The buckets themselves remain private.
   ============================================================ */

create policy "Elora authenticated users read profile images"
on storage.objects
for select
to authenticated
using (
  bucket_id in ('avatars', 'banners')
);


/* ============================================================
   6. CHAT ATTACHMENT READ ACCESS

   Users can read their own uploaded objects.

   Other conversation members can read an attachment only when:
   - A corresponding database attachment record exists.
   - Its message belongs to a conversation.
   - The current user is allowed to access that conversation.
   ============================================================ */

create policy "Elora users read their own chat attachments"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'chat-attachments'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


create policy "Elora conversation members read chat attachments"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'chat-attachments'
  and exists (
    select 1
    from public.message_attachments as ma
    join public.messages as m
      on m.id = ma.message_id
    where ma.storage_path = storage.objects.name
      and private.is_conversation_member(m.conversation_id)
  )
);


/* ============================================================
   7. STORY MEDIA READ ACCESS

   Authors can read their own uploaded media.

   Other users must pass the story visibility helper, which
   checks expiry, audience and blocking rules.
   ============================================================ */

create policy "Elora users read their own story media"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'story-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


create policy "Elora viewers read permitted story media"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'story-media'
  and exists (
    select 1
    from public.stories as s
    where s.media_path = storage.objects.name
      and private.can_view_story(s.id)
  )
);


/* ============================================================
   8. CHAT WALLPAPER READ ACCESS

   Only the owner can read their wallpaper objects.
   ============================================================ */

create policy "Elora users read their own chat wallpapers"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'chat-wallpapers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


/* ============================================================
   END OF ELORA STORAGE SETUP
   ============================================================ */
