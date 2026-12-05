
/* =====================================================
   ELORA — INITIAL DATABASE SCHEMA
   File #21 — Initial Schema Migration (Security-Reviewed Revision)
   PostgreSQL / Supabase
   ===================================================== */


/* =====================================================
   1. PRIVATE SCHEMA AND SHARED FUNCTIONS
   ===================================================== */

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated;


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


create or replace function private.is_conversation_member(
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
  );
$$;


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
    or private.is_conversation_admin(p_conversation_id);
$$;


create or replace function private.are_friends(
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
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


revoke all on function private.set_updated_at() from public;
revoke all on function private.is_conversation_member(uuid) from public;
revoke all on function private.is_conversation_admin(uuid) from public;
revoke all on function private.can_add_conversation_member(uuid, uuid, text) from public;
revoke all on function private.are_friends(uuid) from public;
revoke all on function private.is_call_participant(uuid) from public;

grant execute on function private.is_conversation_member(uuid)
  to authenticated;

grant execute on function private.is_conversation_admin(uuid)
  to authenticated;

grant execute on function private.can_add_conversation_member(uuid, uuid, text)
  to authenticated;

grant execute on function private.are_friends(uuid)
  to authenticated;

grant execute on function private.is_call_participant(uuid)
  to authenticated;


/* =====================================================
   2. USER PROFILES
   ===================================================== */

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
    )
);


/* =====================================================
   3. USER PREFERENCES
   ===================================================== */

create table public.user_preferences (
  user_id uuid primary key references auth.users(id)
    on delete cascade,

  theme_id text,

  reduced_motion boolean not null default false,
  animations_enabled boolean not null default true,

  online_status_visibility text not null default 'everyone'
    check (
      online_status_visibility in ('everyone', 'friends', 'nobody')
    ),

  last_seen_visibility text not null default 'everyone'
    check (
      last_seen_visibility in ('everyone', 'friends', 'nobody')
    ),

  read_receipts_enabled boolean not null default true,

  story_default_audience text not null default 'friends'
    check (
      story_default_audience in ('everyone', 'friends', 'close_friends')
    ),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


/* =====================================================
   4. BLOCKED USERS
   ===================================================== */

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


/* =====================================================
   5. FRIEND REQUESTS
   ===================================================== */

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),

  sender_id uuid not null references auth.users(id)
    on delete cascade,

  recipient_id uuid not null references auth.users(id)
    on delete cascade,

  status text not null default 'pending'
    check (
      status in ('pending', 'accepted', 'rejected', 'cancelled')
    ),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint friend_requests_no_self_request
    check (sender_id <> recipient_id),

  constraint friend_requests_unique_pair
    unique (sender_id, recipient_id)
);


/* =====================================================
   6. FRIENDSHIPS
   ===================================================== */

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


/* =====================================================
   7. CONVERSATIONS
   ===================================================== */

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
    check (type <> 'group' or title is not null)
);


/* =====================================================
   8. CONVERSATION MEMBERS
   ===================================================== */

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  role text not null default 'member'
    check (role in ('owner', 'admin', 'member')),

  joined_at timestamptz not null default now(),

  last_read_at timestamptz,

  archived_at timestamptz,
  pinned_at timestamptz,
  muted_until timestamptz,

  primary key (conversation_id, user_id)
);


/* =====================================================
   9. PER-USER CONVERSATION SETTINGS
   ===================================================== */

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


/* =====================================================
   10. MESSAGES
   ===================================================== */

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
      or message_type in ('image', 'video', 'audio', 'file')
    )
);


/* =====================================================
   11. MESSAGE ATTACHMENTS
   ===================================================== */

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),

  message_id uuid not null references public.messages(id)
    on delete cascade,

  uploaded_by uuid not null references auth.users(id)
    on delete restrict,

  storage_path text not null,

  file_name text not null,
  mime_type text not null,
  file_size bigint not null
    check (file_size >= 0),

  created_at timestamptz not null default now()
);


/* =====================================================
   12. MESSAGE DELIVERY AND READ RECEIPTS
   ===================================================== */

create table public.message_receipts (
  message_id uuid not null references public.messages(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  delivered_at timestamptz,
  read_at timestamptz,

  primary key (message_id, user_id)
);


/* =====================================================
   13. MESSAGE REACTIONS
   ===================================================== */

create table public.message_reactions (
  id uuid primary key default gen_random_uuid(),

  message_id uuid not null references public.messages(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  emoji text not null,

  created_at timestamptz not null default now(),

  constraint message_reactions_unique
    unique (message_id, user_id, emoji)
);


/* =====================================================
   14. STORIES / UPDATES
   ===================================================== */

create table public.stories (
  id uuid primary key default gen_random_uuid(),

  author_id uuid not null references auth.users(id)
    on delete cascade,

  media_path text,
  text_content text,

  story_type text not null default 'text'
    check (story_type in ('text', 'image', 'video')),

  audience text not null default 'friends'
    check (audience in ('everyone', 'friends', 'close_friends')),

  created_at timestamptz not null default now(),

  expires_at timestamptz not null default (now() + interval '24 hours'),

  constraint stories_content_required
    check (
      text_content is not null
      or media_path is not null
    )
);


/* =====================================================
   15. STORY VIEWS
   ===================================================== */

create table public.story_views (
  story_id uuid not null references public.stories(id)
    on delete cascade,

  viewer_id uuid not null references auth.users(id)
    on delete cascade,

  viewed_at timestamptz not null default now(),

  primary key (story_id, viewer_id)
);


/* =====================================================
   16. IN-APP NOTIFICATIONS
   ===================================================== */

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


/* =====================================================
   17. CALLS
   ===================================================== */

create table public.calls (
  id uuid primary key default gen_random_uuid(),

  conversation_id uuid references public.conversations(id)
    on delete set null,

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

  created_at timestamptz not null default now()
);


/* =====================================================
   18. CALL PARTICIPANTS
   ===================================================== */

create table public.call_participants (
  call_id uuid not null references public.calls(id)
    on delete cascade,

  user_id uuid not null references auth.users(id)
    on delete cascade,

  joined_at timestamptz,
  left_at timestamptz,

  primary key (call_id, user_id)
);


/* =====================================================
   19. BROWSER PUSH SUBSCRIPTIONS
   ===================================================== */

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


/* =====================================================
   20. INDEXES
   ===================================================== */

create index profiles_username_search_idx
  on public.profiles (username);

create index friend_requests_recipient_status_idx
  on public.friend_requests (recipient_id, status);

create index friend_requests_sender_status_idx
  on public.friend_requests (sender_id, status);

create index conversation_members_user_idx
  on public.conversation_members (user_id, joined_at desc);

create index conversations_last_message_idx
  on public.conversations (last_message_at desc);

create index messages_conversation_created_idx
  on public.messages (conversation_id, created_at desc);

create index messages_sender_idx
  on public.messages (sender_id, created_at desc);

create index message_attachments_message_idx
  on public.message_attachments (message_id);

create index message_receipts_user_idx
  on public.message_receipts (user_id, read_at);

create index stories_author_expiry_idx
  on public.stories (author_id, expires_at desc);

create index stories_expiry_idx
  on public.stories (expires_at);

create index notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index notifications_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;

create index calls_created_idx
  on public.calls (created_at desc);


/* =====================================================
   21. AUTOMATIC UPDATED_AT TRIGGERS
   ===================================================== */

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


/* =====================================================
   22. CREATE PROFILE AFTER AUTH SIGNUP
   ===================================================== */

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


/* =====================================================
   23. CREATE FRIENDSHIP WHEN REQUEST IS ACCEPTED
   ===================================================== */

create or replace function private.create_friendship_on_accept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'accepted'
     and old.status is distinct from 'accepted' then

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

revoke all on function private.create_friendship_on_accept() from public;

create trigger friend_request_accepted
after update of status on public.friend_requests
for each row execute function private.create_friendship_on_accept();


/* =====================================================
   24. ENABLE ROW LEVEL SECURITY
   ===================================================== */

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


/* =====================================================
   25. PROFILE POLICIES
   ===================================================== */

create policy "Authenticated users can discover profiles"
on public.profiles
for select
to authenticated
using (true);

create policy "Users can update their own profile"
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

revoke update on public.profiles from authenticated;
grant update (username, display_name, about, avatar_path, banner_path, updated_at)
  on public.profiles to authenticated;


/* =====================================================
   26. USER PREFERENCE POLICIES
   ===================================================== */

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
  story_default_audience,
  updated_at
) on public.user_preferences to authenticated;


/* =====================================================
   27. BLOCK POLICIES
   ===================================================== */

create policy "Users can manage their own blocks"
on public.user_blocks
for all
to authenticated
using (blocker_id = (select auth.uid()))
with check (blocker_id = (select auth.uid()));


/* =====================================================
   28. FRIEND REQUEST POLICIES
   ===================================================== */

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
);

create policy "Recipients can accept or reject requests"
on public.friend_requests
for update
to authenticated
using (recipient_id = (select auth.uid()))
with check (
  recipient_id = (select auth.uid())
  and status in ('accepted', 'rejected')
);

create policy "Senders can cancel their requests"
on public.friend_requests
for update
to authenticated
using (sender_id = (select auth.uid()))
with check (
  sender_id = (select auth.uid())
  and status = 'cancelled'
);


/* =====================================================
   29. FRIENDSHIP POLICIES
   ===================================================== */

create policy "Users can view their friendships"
on public.friendships
for select
to authenticated
using (
  user_low = (select auth.uid())
  or user_high = (select auth.uid())
);


/* =====================================================
   30. CONVERSATION POLICIES
   ===================================================== */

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

create policy "Conversation admins can update conversations"
on public.conversations
for update
to authenticated
using (private.is_conversation_admin(id))
with check (private.is_conversation_admin(id));


/* =====================================================
   31. CONVERSATION MEMBER POLICIES
   ===================================================== */

create policy "Members can view conversation membership"
on public.conversation_members
for select
to authenticated
using (
  private.is_conversation_member(conversation_id)
);

create policy "Conversation creators and admins can add members"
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

create policy "Users or admins can update membership"
on public.conversation_members
for update
to authenticated
using (
  user_id = (select auth.uid())
  or private.is_conversation_admin(conversation_id)
)
with check (
  user_id = (select auth.uid())
  or private.is_conversation_admin(conversation_id)
);

-- Prevent users from changing their own role or transferring membership
-- by restricting updates to per-user conversation state columns.
revoke update on public.conversation_members from authenticated;
grant update (last_read_at, archived_at, pinned_at, muted_until)
  on public.conversation_members to authenticated;

create policy "Users or admins can remove membership"
on public.conversation_members
for delete
to authenticated
using (
  user_id = (select auth.uid())
  or private.is_conversation_admin(conversation_id)
);


/* =====================================================
   32. CONVERSATION SETTINGS POLICIES
   ===================================================== */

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


/* =====================================================
   33. MESSAGE POLICIES
   ===================================================== */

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

-- Keep message ownership, conversation, and timestamps immutable to clients.
revoke update on public.messages from authenticated;
grant update (body, edited_at, deleted_at)
  on public.messages to authenticated;

create policy "Senders can delete their own messages"
on public.messages
for delete
to authenticated
using (
  sender_id = (select auth.uid())
);


/* =====================================================
   34. ATTACHMENT POLICIES
   ===================================================== */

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
using (uploaded_by = (select auth.uid()));


/* =====================================================
   35. MESSAGE RECEIPT POLICIES
   ===================================================== */

create policy "Users can view receipts in their conversations"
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

create policy "Users can update their own receipts"
on public.message_receipts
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

create policy "Users can update their own receipt state"
on public.message_receipts
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));


/* =====================================================
   36. REACTION POLICIES
   ===================================================== */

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
using (user_id = (select auth.uid()));


/* =====================================================
   37. STORY POLICIES
   ===================================================== */

create policy "Users can view available stories"
on public.stories
for select
to authenticated
using (
  expires_at > now()
  and (
    author_id = (select auth.uid())
    or audience = 'everyone'
    or (
      audience = 'friends'
      and private.are_friends(author_id)
    )
  )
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
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));

revoke update on public.stories from authenticated;
grant update (media_path, text_content, story_type, audience, expires_at)
  on public.stories to authenticated;

create policy "Authors can delete their stories"
on public.stories
for delete
to authenticated
using (author_id = (select auth.uid()));


/* =====================================================
   38. STORY VIEW POLICIES
   ===================================================== */

create policy "Authors and viewers can see story views"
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

create policy "Users can record their own story views"
on public.story_views
for insert
to authenticated
with check (
  viewer_id = (select auth.uid())
  and exists (
    select 1
    from public.stories s
    where s.id = story_id
      and s.expires_at > now()
      and (
        s.author_id = (select auth.uid())
        or s.audience = 'everyone'
        or (
          s.audience = 'friends'
          and private.are_friends(s.author_id)
        )
      )
  )
);


/* =====================================================
   39. NOTIFICATION POLICIES
   ===================================================== */

create policy "Users can view their notifications"
on public.notifications
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Users can mark their notifications as read"
on public.notifications
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;


/* =====================================================
   40. CALL POLICIES
   ===================================================== */

create policy "Call participants can view calls"
on public.calls
for select
to authenticated
using (
  private.is_call_participant(id)
);

create policy "Users can initiate calls"
on public.calls
for insert
to authenticated
with check (
  initiated_by = (select auth.uid())
);

create policy "Call initiators can update calls"
on public.calls
for update
to authenticated
using (
  initiated_by = (select auth.uid())
)
with check (
  initiated_by = (select auth.uid())
);

revoke update on public.calls from authenticated;
grant update (status, started_at, ended_at)
  on public.calls to authenticated;

create policy "Participants can view call members"
on public.call_participants
for select
to authenticated
using (
  private.is_call_participant(call_id)
);

create policy "Users can join calls"
on public.call_participants
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  or exists (
    select 1
    from public.calls c
    where c.id = call_id
      and c.initiated_by = (select auth.uid())
  )
);

create policy "Users can update their own call participation"
on public.call_participants
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke update on public.call_participants from authenticated;
grant update (joined_at, left_at)
  on public.call_participants to authenticated;


/* =====================================================
   41. PUSH SUBSCRIPTION POLICIES
   ===================================================== */

create policy "Users can view their push subscriptions"
on public.push_subscriptions
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Users can register their push subscriptions"
on public.push_subscriptions
for insert
to authenticated
with check (user_id = (select auth.uid()));

create policy "Users can update their push subscriptions"
on public.push_subscriptions
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Users can delete their push subscriptions"
on public.push_subscriptions
for delete
to authenticated
using (user_id = (select auth.uid()));


/* =====================================================
   42. REALTIME PUBLICATION
   ===================================================== */

/*
  Realtime is used for database changes.

  Enable only the tables that need live database
  change events. Presence and typing indicators
  will use Realtime channels separately.
*/

alter publication supabase_realtime
  add table public.messages;

alter publication supabase_realtime
  add table public.message_receipts;

alter publication supabase_realtime
  add table public.message_reactions;

alter publication supabase_realtime
  add table public.conversation_members;

alter publication supabase_realtime
  add table public.notifications;

alter publication supabase_realtime
  add table public.stories;

alter publication supabase_realtime
  add table public.calls;

alter publication supabase_realtime
  add table public.call_participants;


/* =====================================================
   END OF ELORA INITIAL SCHEMA
   ===================================================== */
