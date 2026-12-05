
/* ============================================================
   ELORA — INITIAL DATABASE SCHEMA
   PostgreSQL / Supabase
   Revised security-focused schema

   Creates:
   - Profiles and preferences
   - Blocks, friend requests and friendships
   - Direct and group conversations
   - Messages, attachments, receipts and reactions
   - Stories and story views
   - Notifications
   - Calls and call participants
   - Push subscriptions
   - Security helper functions
   - RLS policies, triggers and indexes
   - Realtime publication membership

   IMPORTANT:
   Run on a clean Supabase database.
   Storage buckets and WebRTC Broadcast policies
   are handled by separate migrations.
   ============================================================ */


/* ============================================================
   1. PRIVATE SCHEMA
   ============================================================ */

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated;


/* ============================================================
   2. PROFILES
   ============================================================ */

create table public.profiles (
  id uuid primary key references auth.users(id)
    on delete cascade,

  username text unique,
  display_name text,
  about text,

  avatar_path text,
  banner_path text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_username_format
    check (
      username is null
      or username ~ '^[a-z0-9_]{3,30}$'
    ),

  constraint profiles_display_name_length
    check (
      display_name is null
      or char_length(display_name) <= 80
    ),

  constraint profiles_about_length
    check (
      about is null
      or char_length(about) <= 500
    )
);


/* ============================================================
   3. USER PREFERENCES
   ============================================================ */

create table public.user_preferences (
  user_id uuid primary key references auth.users(id)
    on delete cascade,

  theme_id text,

  reduced_motion boolean not null default false,
  animations_enabled boolean not null default true,

  online_status_visibility text not null default 'everyone'
    check (
      online_status_visibility in (
        'everyone',
        'friends',
        'nobody'
      )
    ),

  last_seen_visibility text not null default 'everyone'
    check (
      last_seen_visibility in (
        'everyone',
        'friends',
        'nobody'
      )
    ),

  read_receipts_enabled boolean not null default true,

  story_default_audience text not null default 'friends'
    check (
      story_default_audience in (
        'everyone',
        'friends'
      )
    ),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


/* ============================================================
   4. USER BLOCKS
   ============================================================ */

create table public.user_blocks (
  blocker_id uuid not null references auth.users(id)
    on delete cascade,

  blocked_id uuid not null references auth.users(id)
    on delete cascade,

  created_at timestamptz not null default now(),

  primary key (blocker_id, blocked_id),

  constraint user_blocks_no_self_block
    check (blocker_id <> blocked_id)
);


/* ============================================================
   5. FRIEND REQUESTS
   ============================================================ */

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),

  sender_id uuid not null references auth.users(id)
    on delete cascade,

  recipient_id uuid not null references auth.users(id)
    on delete cascade,

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'accepted',
        'rejected',
        'cancelled'
      )
    ),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint friend_requests_no_self_request
    check (sender_id <> recipient_id),

  constraint friend_requests_unique_pair
    unique (sender_id, recipient_id)
);


/* ============================================================
   6. FRIENDSHIPS
   ============================================================ */

create table public.friendships (
  user_low uuid not null references auth.users(id)
    on delete cascade,

  user_high uuid not null references auth.users(id)
    on delete cascade,

  created_at timestamptz not null default now(),

  primary key (user_low, user_high),

  constraint friendships_canonical_order
    check (user_low < user_high)
);


/* ============================================================
   7. CONVERSATIONS
   ============================================================ */

create table public.conversations (
  id uuid primary key default gen_random_uuid(),

  type text not null
    check (type in ('direct', 'group')),

  title text,
  description text,
  avatar_path text,

  created_by uuid not null references auth.users(id)
    on delete restrict,

  last_message_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint group_title_required
    check (
      type <> 'group'
      or (
        title is not null
        and char_length(trim(title)) > 0
      )
    )
);


/* ============================================================
   8. CONVERSATION MEMBERS
   ============================================================ */

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  role text not null default 'member'
    check (
      role in ('owner', 'admin', 'member')
    ),

  joined_at timestamptz not null default now(),

  last_read_at timestamptz,

  archived_at timestamptz,
  pinned_at timestamptz,
  muted_until timestamptz,

  primary key (conversation_id, user_id)
);


/* ============================================================
   9. CONVERSATION SETTINGS
   ============================================================ */

create table public.conversation_settings (
  conversation_id uuid not null references public.conversations(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  private_nickname text,

  wallpaper_id text,

  custom_background_color text,
  custom_outgoing_bubble_color text,
  custom_incoming_bubble_color text,

  notifications_muted boolean not null default false,
  notification_sound_enabled boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  primary key (conversation_id, user_id)
);


/* ============================================================
   10. MESSAGES
   ============================================================ */

create table public.messages (
  id uuid primary key default gen_random_uuid(),

  conversation_id uuid not null references public.conversations(id)
    on delete cascade,

  sender_id uuid not null references auth.users(id)
    on delete restrict,

  body text,

  message_type text not null default 'text'
    check (
      message_type in (
        'text',
        'image',
        'video',
        'audio',
        'file',
        'system',
        'ai'
      )
    ),

  reply_to_message_id uuid references public.messages(id)
    on delete set null,

  forwarded_from_message_id uuid references public.messages(id)
    on delete set null,

  edited_at timestamptz,
  deleted_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint messages_body_or_attachment
    check (
      body is not null
      or message_type in (
        'image',
        'video',
        'audio',
        'file'
      )
    ),

  constraint messages_body_length
    check (
      body is null
      or char_length(body) <= 20000
    )
);


/* ============================================================
   11. MESSAGE ATTACHMENTS
   ============================================================ */

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),

  message_id uuid not null references public.messages(id)
    on delete cascade,

  uploaded_by uuid not null references auth.users(id)
    on delete restrict,

  storage_path text not null unique,

  file_name text not null,
  mime_type text not null,

  file_size bigint not null
    check (file_size > 0),

  created_at timestamptz not null default now()
);


/* ============================================================
   12. MESSAGE RECEIPTS
   ============================================================ */

create table public.message_receipts (
  message_id uuid not null references public.messages(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  delivered_at timestamptz,
  read_at timestamptz,

  primary key (message_id, user_id),

  constraint receipt_read_requires_delivery
    check (
      read_at is null
      or delivered_at is not null
    )
);


/* ============================================================
   13. MESSAGE REACTIONS
   ============================================================ */

create table public.message_reactions (
  id uuid primary key default gen_random_uuid(),

  message_id uuid not null references public.messages(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  emoji text not null,

  created_at timestamptz not null default now(),

  constraint message_reactions_unique
    unique (message_id, user_id, emoji),

  constraint message_reaction_emoji_length
    check (char_length(emoji) <= 32)
);


/* ============================================================
   14. STORIES
   ============================================================ */

create table public.stories (
  id uuid primary key default gen_random_uuid(),

  author_id uuid not null references auth.users(id)
    on delete cascade,

  media_path text,
  text_content text,

  story_type text not null default 'text'
    check (
      story_type in ('text', 'image', 'video')
    ),

  audience text not null default 'friends'
    check (
      audience in ('everyone', 'friends')
    ),

  created_at timestamptz not null default now(),

  expires_at timestamptz not null
    default (now() + interval '24 hours'),

  constraint stories_content_required
    check (
      text_content is not null
      or media_path is not null
    ),

  constraint stories_type_content
    check (
      (story_type = 'text' and text_content is not null)
      or
      (story_type = 'image' and media_path is not null)
      or
      (story_type = 'video' and media_path is not null)
    ),

  constraint stories_expiry_valid
    check (
      expires_at > created_at
      and expires_at <= created_at + interval '24 hours'
    ),

  constraint stories_text_length
    check (
      text_content is null
      or char_length(text_content) <= 2000
    )
);


/* ============================================================
   15. STORY VIEWS
   ============================================================ */

create table public.story_views (
  story_id uuid not null references public.stories(id)
    on delete cascade,

  viewer_id uuid not null references auth.users(id)
    on delete cascade,

  viewed_at timestamptz not null default now(),

  primary key (story_id, viewer_id)
);


/* ============================================================
   16. NOTIFICATIONS
   ============================================================ */

create table public.notifications (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null references auth.users(id)
    on delete cascade,

  actor_id uuid references auth.users(id)
    on delete set null,

  notification_type text not null
    check (
      notification_type in (
        'message',
        'call',
        'missed_call',
        'friend_request',
        'group_invite',
        'story'
      )
    ),

  title text not null,
  description text,

  entity_type text,
  entity_id uuid,

  read_at timestamptz,

  created_at timestamptz not null default now()
);


/* ============================================================
   17. CALLS
   ============================================================ */

create table public.calls (
  id uuid primary key default gen_random_uuid(),

  conversation_id uuid not null references public.conversations(id)
    on delete cascade,

  initiated_by uuid not null references auth.users(id)
    on delete restrict,

  call_type text not null
    check (call_type in ('audio', 'video')),

  status text not null default 'initiated'
    check (
      status in (
        'initiated',
        'ringing',
        'active',
        'ended',
        'missed',
        'rejected',
        'failed'
      )
    ),

  started_at timestamptz,
  ended_at timestamptz,

  created_at timestamptz not null default now(),

  constraint calls_end_after_start
    check (
      ended_at is null
      or (
        started_at is not null
        and ended_at >= started_at
      )
    )
);


/* ============================================================
   18. CALL PARTICIPANTS
   ============================================================ */

create table public.call_participants (
  call_id uuid not null references public.calls(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  joined_at timestamptz,
  left_at timestamptz,

  primary key (call_id, user_id),

  constraint call_participant_leave_after_join
    check (
      left_at is null
      or (
        joined_at is not null
        and left_at >= joined_at
      )
    )
);


/* ============================================================
   19. PUSH SUBSCRIPTIONS
   ============================================================ */

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null references auth.users(id)
    on delete cascade,

  endpoint text not null unique,

  p256dh_key text not null,
  auth_key text not null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


/* ============================================================
   20. INDEXES
   ============================================================ */

create index friend_requests_recipient_status_idx
  on public.friend_requests (recipient_id, status);

create index friend_requests_sender_status_idx
  on public.friend_requests (sender_id, status);

create index friendships_user_high_idx
  on public.friendships (user_high);

create index user_blocks_blocked_idx
  on public.user_blocks (blocked_id);

create index conversation_members_user_idx
  on public.conversation_members (user_id, joined_at desc);

create index conversations_last_message_idx
  on public.conversations (last_message_at desc);

create index messages_conversation_created_idx
  on public.messages (conversation_id, created_at desc);

create index messages_sender_idx
  on public.messages (sender_id, created_at desc);

create index messages_reply_idx
  on public.messages (reply_to_message_id)
  where reply_to_message_id is not null;

create index messages_forward_idx
  on public.messages (forwarded_from_message_id)
  where forwarded_from_message_id is not null;

create index message_attachments_message_idx
  on public.message_attachments (message_id);

create index message_receipts_user_idx
  on public.message_receipts (user_id, read_at);

create index message_reactions_message_idx
  on public.message_reactions (message_id);

create index stories_author_expiry_idx
  on public.stories (author_id, expires_at desc);

create index stories_expiry_idx
  on public.stories (expires_at);

create index story_views_viewer_idx
  on public.story_views (viewer_id, viewed_at desc);

create index notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index notifications_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;

create index calls_conversation_created_idx
  on public.calls (conversation_id, created_at desc);

create index call_participants_user_idx
  on public.call_participants (user_id);

create index push_subscriptions_user_idx
  on public.push_subscriptions (user_id);


/* ============================================================
   21. SECURITY HELPER FUNCTIONS

   SECURITY DEFINER functions bypass RLS.
   They must be narrowly scoped and use auth.uid().
   ============================================================ */


/* 21A. Check whether the signed-in user has blocked
   the supplied user, or has been blocked by them. */

create or replace function private.is_blocked_with(
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is null
    or p_user_id is null
    or exists (
      select 1
      from public.user_blocks ub
      where (
        ub.blocker_id = (select auth.uid())
        and ub.blocked_id = p_user_id
      )
      or (
        ub.blocker_id = p_user_id
        and ub.blocked_id = (select auth.uid())
      )
    );
$$;


/* 21B. Friendship check relative to auth.uid(). */

create or replace function private.are_friends(
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and p_user_id is not null
    and exists (
      select 1
      from public.friendships f
      where (
        f.user_low = (select auth.uid())
        and f.user_high = p_user_id
      )
      or (
        f.user_high = (select auth.uid())
        and f.user_low = p_user_id
      )
    );
$$;


/* 21C. Conversation membership.
   Direct conversations are inaccessible to either party
   after a block. Group membership is not removed by blocking. */

create or replace function private.is_conversation_member(
  p_conversation_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.conversation_members cm
      where cm.conversation_id = p_conversation_id
        and cm.user_id = (select auth.uid())
    )
    and not exists (
      select 1
      from public.conversations c
      join public.conversation_members other_member
        on other_member.conversation_id = c.id
      where c.id = p_conversation_id
        and c.type = 'direct'
        and other_member.user_id <> (select auth.uid())
        and private.is_blocked_with(other_member.user_id)
    );
$$;


/* 21D. Conversation admin check. */

create or replace function private.is_conversation_admin(
  p_conversation_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner', 'admin')
  );
$$;


/* 21E. Conversation owner check. */

create or replace function private.is_conversation_owner(
  p_conversation_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
      and cm.role = 'owner'
  );
$$;


/* 21F. Member addition rules.
   - Creator may add themselves as initial owner.
   - Admins may add ordinary members.
   - Only owners may appoint admins.
   - No client may assign another owner. */

create or replace function private.can_add_conversation_member(
  p_conversation_id uuid,
  p_user_id uuid,
  p_role text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (
      p_user_id = (select auth.uid())
      and p_role = 'owner'
      and exists (
        select 1
        from public.conversations c
        where c.id = p_conversation_id
          and c.created_by = (select auth.uid())
          and not exists (
            select 1
            from public.conversation_members cm
            where cm.conversation_id = p_conversation_id
          )
      )
    )
    or
    (
      p_role = 'member'
      and private.is_conversation_admin(p_conversation_id)
      and exists (
        select 1
        from public.conversations c
        where c.id = p_conversation_id
          and (
            c.type = 'group'
            or (
              c.type = 'direct'
              and private.are_friends(p_user_id)
              and not private.is_blocked_with(p_user_id)
            )
          )
      )
      and p_user_id <> (select auth.uid())
    )
    or
    (
      p_role = 'admin'
      and private.is_conversation_owner(p_conversation_id)
      and exists (
        select 1
        from public.conversations c
        where c.id = p_conversation_id
          and c.type = 'group'
      )
      and p_user_id <> (select auth.uid())
    );
$$;


/* 21G. Call participant check. */

create or replace function private.is_call_participant(
  p_call_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.call_participants cp
    where cp.call_id = p_call_id
      and cp.user_id = (select auth.uid())
  );
$$;


/* 21H. Story visibility check.
   Reused by story and story-view policies. */

create or replace function private.can_view_story(
  p_story_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.stories s
    where s.id = p_story_id
      and s.expires_at > now()
      and (
        s.author_id = (select auth.uid())
        or (
          not private.is_blocked_with(s.author_id)
          and (
            s.audience = 'everyone'
            or (
              s.audience = 'friends'
              and private.are_friends(s.author_id)
            )
          )
        )
      )
  );
$$;


/* 21I. Prevent cross-conversation replies/forwards. */

create or replace function private.validate_message_references()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reply_to_message_id is not null
     and not exists (
       select 1
       from public.messages m
       where m.id = new.reply_to_message_id
         and m.conversation_id = new.conversation_id
     ) then
    raise exception 'Reply target must belong to the same conversation';
  end if;

  if new.forwarded_from_message_id is not null
     and not exists (
       select 1
       from public.messages m
       where m.id = new.forwarded_from_message_id
     ) then
    raise exception 'Forwarded message does not exist';
  end if;

  return new;
end;
$$;


/* 21J. Protect immutable message receipt fields and timestamps. */

create or replace function private.validate_receipt_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.message_id <> old.message_id
     or new.user_id <> old.user_id then
    raise exception 'Receipt ownership cannot be changed';
  end if;

  if old.delivered_at is not null
     and new.delivered_at is distinct from old.delivered_at then
    raise exception 'Delivery timestamp cannot be changed';
  end if;

  if old.read_at is not null
     and new.read_at is distinct from old.read_at then
    raise exception 'Read timestamp cannot be changed';
  end if;

  if new.read_at is not null and new.delivered_at is null then
    raise exception 'A read receipt must also be delivered';
  end if;

  return new;
end;
$$;


/* 21K. Updated timestamp trigger function. */

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


/* Restrict helper execution. */

revoke all on all functions in schema private from public;

grant execute on function private.is_blocked_with(uuid)
  to authenticated;

grant execute on function private.are_friends(uuid)
  to authenticated;

grant execute on function private.is_conversation_member(uuid)
  to authenticated;

grant execute on function private.is_conversation_admin(uuid)
  to authenticated;

grant execute on function private.is_conversation_owner(uuid)
  to authenticated;

grant execute on function private.can_add_conversation_member(uuid, uuid, text)
  to authenticated;

grant execute on function private.is_call_participant(uuid)
  to authenticated;

grant execute on function private.can_view_story(uuid)
  to authenticated;


/* ============================================================
   22. TRIGGERS
   ============================================================ */


/* Updated timestamps. */

create trigger profiles_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger preferences_updated_at
before update on public.user_preferences
for each row execute function private.set_updated_at();

create trigger friend_requests_updated_at
before update on public.friend_requests
for each row execute function private.set_updated_at();

create trigger conversations_updated_at
before update on public.conversations
for each row execute function private.set_updated_at();

create trigger conversation_settings_updated_at
before update on public.conversation_settings
for each row execute function private.set_updated_at();

create trigger messages_updated_at
before update on public.messages
for each row execute function private.set_updated_at();

create trigger push_subscriptions_updated_at
before update on public.push_subscriptions
for each row execute function private.set_updated_at();


/* Message reference validation. */

create trigger messages_validate_references
before insert or update of
  conversation_id,
  reply_to_message_id,
  forwarded_from_message_id
on public.messages
for each row execute function private.validate_message_references();


/* Receipt validation. */

create trigger message_receipts_validate_update
before update on public.message_receipts
for each row execute function private.validate_receipt_update();


/* ============================================================
   23. AUTH SIGNUP PROFILE CREATION
   ============================================================ */

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id,
    display_name
  )
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), '')
  );

  insert into public.user_preferences (user_id)
  values (new.id);

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();


/* ============================================================
   24. FRIENDSHIP CREATION ON ACCEPTANCE
   ============================================================ */

create or replace function private.create_friendship_on_accept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'accepted'
     and old.status is distinct from 'accepted' then

    if exists (
      select 1
      from public.user_blocks ub
      where (
        ub.blocker_id = new.sender_id
        and ub.blocked_id = new.recipient_id
      )
      or (
        ub.blocker_id = new.recipient_id
        and ub.blocked_id = new.sender_id
      )
    ) then
      raise exception 'Cannot accept a friend request while blocked';
    end if;

    insert into public.friendships (
      user_low,
      user_high
    )
    values (
      least(new.sender_id, new.recipient_id),
      greatest(new.sender_id, new.recipient_id)
    )
    on conflict do nothing;
  end if;

  return new;
end;
$$;

revoke all on function private.create_friendship_on_accept()
  from public;

create trigger friend_request_accepted
after update of status on public.friend_requests
for each row execute function private.create_friendship_on_accept();


/* ============================================================
   25. ENABLE ROW LEVEL SECURITY
   ============================================================ */

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_blocks enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.conversation_settings enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;
alter table public.message_receipts enable row level security;
alter table public.message_reactions enable row level security;
alter table public.stories enable row level security;
alter table public.story_views enable row level security;
alter table public.notifications enable row level security;
alter table public.calls enable row level security;
alter table public.call_participants enable row level security;
alter table public.push_subscriptions enable row level security;


/* ============================================================
   26. TABLE PRIVILEGES
   RLS policies remain the actual row-level security boundary.
   ============================================================ */

grant select, insert, update, delete on
  public.profiles,
  public.user_preferences,
  public.user_blocks,
  public.friend_requests,
  public.friendships,
  public.conversations,
  public.conversation_members,
  public.conversation_settings,
  public.messages,
  public.message_attachments,
  public.message_receipts,
  public.message_reactions,
  public.stories,
  public.story_views,
  public.notifications,
  public.calls,
  public.call_participants,
  public.push_subscriptions
to authenticated;


/* ============================================================
   27. PROFILE POLICIES
   ============================================================ */

create policy "Users can discover permitted profiles"
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid())
  or not private.is_blocked_with(id)
);

create policy "Users can update their own profile"
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

revoke update on public.profiles from authenticated;

grant update (
  username,
  display_name,
  about,
  avatar_path,
  banner_path
)
on public.profiles to authenticated;


/* ============================================================
   28. USER PREFERENCE POLICIES
   ============================================================ */

create policy "Users can read their preferences"
on public.user_preferences
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Users can update their preferences"
on public.user_preferences
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke update on public.user_preferences from authenticated;

grant update (
  theme_id,
  reduced_motion,
  animations_enabled,
  online_status_visibility,
  last_seen_visibility,
  read_receipts_enabled,
  story_default_audience
)
on public.user_preferences to authenticated;


/* ============================================================
   29. BLOCK POLICIES
   ============================================================ */

create policy "Users can view their own blocks"
on public.user_blocks
for select
to authenticated
using (blocker_id = (select auth.uid()));

create policy "Users can create their own blocks"
on public.user_blocks
for insert
to authenticated
with check (
  blocker_id = (select auth.uid())
  and blocked_id <> (select auth.uid())
);

create policy "Users can remove their own blocks"
on public.user_blocks
for delete
to authenticated
using (blocker_id = (select auth.uid()));


/* ============================================================
   30. FRIEND REQUEST POLICIES
   ============================================================ */

create policy "Users can view their friend requests"
on public.friend_requests
for select
to authenticated
using (
  sender_id = (select auth.uid())
  or recipient_id = (select auth.uid())
);

create policy "Users can send friend requests"
on public.friend_requests
for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and recipient_id <> (select auth.uid())
  and not private.is_blocked_with(recipient_id)
  and not private.are_friends(recipient_id)
);

create policy "Recipients can respond to pending requests"
on public.friend_requests
for update
to authenticated
using (
  recipient_id = (select auth.uid())
  and status = 'pending'
)
with check (
  recipient_id = (select auth.uid())
  and status in ('accepted', 'rejected')
  and not private.is_blocked_with(sender_id)
);

create policy "Senders can cancel pending requests"
on public.friend_requests
for update
to authenticated
using (
  sender_id = (select auth.uid())
  and status = 'pending'
)
with check (
  sender_id = (select auth.uid())
  and status = 'cancelled'
);

create policy "Senders can resend old requests"
on public.friend_requests
for update
to authenticated
using (
  sender_id = (select auth.uid())
  and status in ('cancelled', 'rejected')
)
with check (
  sender_id = (select auth.uid())
  and status = 'pending'
  and not private.is_blocked_with(recipient_id)
  and not private.are_friends(recipient_id)
);

revoke update on public.friend_requests from authenticated;
grant update (status)
on public.friend_requests to authenticated;


/* ============================================================
   31. FRIENDSHIP POLICIES
   ============================================================ */

create policy "Users can view their friendships"
on public.friendships
for select
to authenticated
using (
  user_low = (select auth.uid())
  or user_high = (select auth.uid())
);


/* ============================================================
   32. CONVERSATION POLICIES
   ============================================================ */

create policy "Members can view their conversations"
on public.conversations
for select
to authenticated
using (
  private.is_conversation_member(id)
);

create policy "Users can create conversations"
on public.conversations
for insert
to authenticated
with check (
  created_by = (select auth.uid())
);

create policy "Conversation admins can update permitted details"
on public.conversations
for update
to authenticated
using (
  private.is_conversation_admin(id)
)
with check (
  private.is_conversation_admin(id)
);

revoke update on public.conversations from authenticated;

grant update (
  title,
  description,
  avatar_path,
  last_message_at
)
on public.conversations to authenticated;


/* ============================================================
   33. CONVERSATION MEMBER POLICIES
   ============================================================ */

create policy "Members can view conversation membership"
on public.conversation_members
for select
to authenticated
using (
  private.is_conversation_member(conversation_id)
);

create policy "Creators and admins can add members"
on public.conversation_members
for insert
to authenticated
with check (
  private.can_add_conversation_member(
    conversation_id,
    user_id,
    role
  )
);

create policy "Users can update their own membership state"
on public.conversation_members
for update
to authenticated
using (
  user_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
)
with check (
  user_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
);

revoke update on public.conversation_members from authenticated;

grant update (
  last_read_at,
  archived_at,
  pinned_at,
  muted_until
)
on public.conversation_members to authenticated;

create policy "Users can leave conversations and admins can remove members"
on public.conversation_members
for delete
to authenticated
using (
  (
    user_id = (select auth.uid())
    and role <> 'owner'
  )
  or (
    private.is_conversation_admin(conversation_id)
    and role = 'member'
  )
  or (
    private.is_conversation_owner(conversation_id)
    and role = 'admin'
  )
);


/* ============================================================
   34. CONVERSATION SETTINGS POLICIES
   ============================================================ */

create policy "Users can manage their conversation settings"
on public.conversation_settings
for all
to authenticated
using (
  user_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
)
with check (
  user_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
);


/* ============================================================
   35. MESSAGE POLICIES
   ============================================================ */

create policy "Conversation members can view messages"
on public.messages
for select
to authenticated
using (
  private.is_conversation_member(conversation_id)
);

create policy "Members can send their own messages"
on public.messages
for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
  and message_type <> 'system'
);

create policy "Senders can update their own messages"
on public.messages
for update
to authenticated
using (
  sender_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
)
with check (
  sender_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
);

revoke update on public.messages from authenticated;

grant update (
  body,
  edited_at,
  deleted_at
)
on public.messages to authenticated;

create policy "Senders can delete their own messages"
on public.messages
for delete
to authenticated
using (
  sender_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
);


/* ============================================================
   36. ATTACHMENT POLICIES
   ============================================================ */

create policy "Members can view message attachments"
on public.message_attachments
for select
to authenticated
using (
  exists (
    select 1
    from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);

create policy "Users can attach files to their messages"
on public.message_attachments
for insert
to authenticated
with check (
  uploaded_by = (select auth.uid())
  and exists (
    select 1
    from public.messages m
    where m.id = message_id
      and m.sender_id = (select auth.uid())
      and private.is_conversation_member(m.conversation_id)
  )
);

create policy "Uploaders can delete their attachments"
on public.message_attachments
for delete
to authenticated
using (
  uploaded_by = (select auth.uid())
);


/* ============================================================
   37. RECEIPT POLICIES
   ============================================================ */

create policy "Members can view conversation receipts"
on public.message_receipts
for select
to authenticated
using (
  exists (
    select 1
    from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);

create policy "Users can create their own receipts"
on public.message_receipts
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.messages m
    where m.id = message_id
      and m.sender_id <> (select auth.uid())
      and private.is_conversation_member(m.conversation_id)
  )
);

create policy "Users can update their own receipts"
on public.message_receipts
for update
to authenticated
using (
  user_id = (select auth.uid())
)
with check (
  user_id = (select auth.uid())
);

revoke update on public.message_receipts from authenticated;

grant update (
  delivered_at,
  read_at
)
on public.message_receipts to authenticated;


/* ============================================================
   38. REACTION POLICIES
   ============================================================ */

create policy "Members can view message reactions"
on public.message_reactions
for select
to authenticated
using (
  exists (
    select 1
    from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);

create policy "Members can add their own reactions"
on public.message_reactions
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);

create policy "Users can remove their own reactions"
on public.message_reactions
for delete
to authenticated
using (
  user_id = (select auth.uid())
);


/* ============================================================
   39. STORY POLICIES
   ============================================================ */

create policy "Users can view permitted stories"
on public.stories
for select
to authenticated
using (
  private.can_view_story(id)
);

create policy "Users can publish their own stories"
on public.stories
for insert
to authenticated
with check (
  author_id = (select auth.uid())
);

create policy "Authors can update their stories"
on public.stories
for update
to authenticated
using (
  author_id = (select auth.uid())
)
with check (
  author_id = (select auth.uid())
);

revoke update on public.stories from authenticated;

grant update (
  media_path,
  text_content,
  story_type,
  audience,
  expires_at
)
on public.stories to authenticated;

create policy "Authors can delete their stories"
on public.stories
for delete
to authenticated
using (
  author_id = (select auth.uid())
);


/* ============================================================
   40. STORY VIEW POLICIES
   ============================================================ */

create policy "Authors and permitted viewers can see story views"
on public.story_views
for select
to authenticated
using (
  viewer_id = (select auth.uid())
  or exists (
    select 1
    from public.stories s
    where s.id = story_id
      and s.author_id = (select auth.uid())
  )
);

create policy "Users can record permitted story views"
on public.story_views
for insert
to authenticated
with check (
  viewer_id = (select auth.uid())
  and private.can_view_story(story_id)
);


/* ============================================================
   41. NOTIFICATION POLICIES
   ============================================================ */

create policy "Users can view their notifications"
on public.notifications
for select
to authenticated
using (
  user_id = (select auth.uid())
);

create policy "Users can mark their notifications as read"
on public.notifications
for update
to authenticated
using (
  user_id = (select auth.uid())
)
with check (
  user_id = (select auth.uid())
);

revoke update on public.notifications from authenticated;

grant update (read_at)
on public.notifications to authenticated;

/* No client INSERT policy.
   Notifications should be created by trusted backend code
   or database triggers. */


/* ============================================================
   42. CALL POLICIES
   ============================================================ */

create policy "Call participants can view calls"
on public.calls
for select
to authenticated
using (
  private.is_call_participant(id)
);

create policy "Conversation members can initiate calls"
on public.calls
for insert
to authenticated
with check (
  initiated_by = (select auth.uid())
  and private.is_conversation_member(conversation_id)
);

create policy "Call initiators can update calls"
on public.calls
for update
to authenticated
using (
  initiated_by = (select auth.uid())
  and private.is_call_participant(id)
)
with check (
  initiated_by = (select auth.uid())
  and private.is_call_participant(id)
);

revoke update on public.calls from authenticated;

grant update (
  status,
  started_at,
  ended_at
)
on public.calls to authenticated;


create policy "Call participants can view participants"
on public.call_participants
for select
to authenticated
using (
  private.is_call_participant(call_id)
);

create policy "Initiators can register conversation participants"
on public.call_participants
for insert
to authenticated
with check (
  exists (
    select 1
    from public.calls c
    join public.conversation_members cm
      on cm.conversation_id = c.conversation_id
    where c.id = call_id
      and c.initiated_by = (select auth.uid())
      and cm.user_id = call_participants.user_id
      and private.is_conversation_member(c.conversation_id)
  )
);

create policy "Participants can update their own call state"
on public.call_participants
for update
to authenticated
using (
  user_id = (select auth.uid())
  and private.is_call_participant(call_id)
)
with check (
  user_id = (select auth.uid())
);

revoke update on public.call_participants from authenticated;

grant update (
  joined_at,
  left_at
)
on public.call_participants to authenticated;


/* ============================================================
   43. PUSH SUBSCRIPTION POLICIES
   ============================================================ */

create policy "Users can view their push subscriptions"
on public.push_subscriptions
for select
to authenticated
using (
  user_id = (select auth.uid())
);

create policy "Users can register their push subscriptions"
on public.push_subscriptions
for insert
to authenticated
with check (
  user_id = (select auth.uid())
);

create policy "Users can update their push subscriptions"
on public.push_subscriptions
for update
to authenticated
using (
  user_id = (select auth.uid())
)
with check (
  user_id = (select auth.uid())
);

create policy "Users can delete their push subscriptions"
on public.push_subscriptions
for delete
to authenticated
using (
  user_id = (select auth.uid())
);


/* ============================================================
   44. REALTIME PUBLICATION
   Add tables only when they are not already included.
   ============================================================ */

do $$
declare
  table_name text;
  realtime_tables text[] := array[
    'messages',
    'friend_requests',
    'message_receipts',
    'message_reactions',
    'message_attachments',
    'conversation_members',
    'notifications',
    'stories',
    'calls',
    'call_participants'
  ];
begin
  if not exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) then
    raise exception 'supabase_realtime publication does not exist';
  end if;

  foreach table_name in array realtime_tables
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format(
        'alter publication supabase_realtime add table public.%I',
        table_name
      );
    end if;
  end loop;
end;
$$;


/* ============================================================
   END OF ELORA INITIAL SCHEMA
   ============================================================ */
