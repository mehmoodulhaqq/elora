begin;

alter table public.conversations
  drop constraint if exists conversations_type_check;

alter table public.conversations
  add constraint conversations_type_check
  check (type in ('direct', 'group', 'ai'));

alter table public.conversations
  add column if not exists ai_active boolean not null default false;

alter table public.messages
  add column if not exists request_id uuid;

create unique index if not exists messages_request_role_unique
  on public.messages (conversation_id, request_id, message_type)
  where request_id is not null;

create index if not exists conversations_ai_owner_updated_idx
  on public.conversations (created_by, updated_at desc)
  where type = 'ai';

create unique index if not exists conversations_one_active_ai_per_user
  on public.conversations (created_by)
  where type = 'ai' and ai_active;

create index if not exists messages_unread_by_conversation_idx
  on public.messages (conversation_id, created_at)
  where deleted_at is null;

grant update (ai_active) on public.conversations to authenticated;

create or replace function public.get_chat_list_summaries()
returns table (
  conversation_id uuid,
  last_read_at timestamptz,
  pinned_at timestamptz,
  latest_message_id uuid,
  latest_sender_id uuid,
  latest_body text,
  latest_message_type text,
  latest_created_at timestamptz,
  latest_deleted_at timestamptz,
  unread_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    cm.conversation_id,
    cm.last_read_at,
    cm.pinned_at,
    latest.id,
    latest.sender_id,
    latest.body,
    latest.message_type,
    latest.created_at,
    latest.deleted_at,
    (
      select count(*)
      from public.messages unread
      where unread.conversation_id = cm.conversation_id
        and unread.sender_id <> (select auth.uid())
        and unread.deleted_at is null
        and (
          cm.last_read_at is null
          or unread.created_at > cm.last_read_at
        )
    ) as unread_count
  from public.conversation_members cm
  left join lateral (
    select
      m.id,
      m.sender_id,
      m.body,
      m.message_type,
      m.created_at,
      m.deleted_at
    from public.messages m
    where m.conversation_id = cm.conversation_id
    order by m.created_at desc, m.id desc
    limit 1
  ) latest on true
  where cm.user_id = (select auth.uid())
    and cm.archived_at is null;
$$;

revoke all on function public.get_chat_list_summaries() from public, anon;
grant execute on function public.get_chat_list_summaries() to authenticated;

create or replace function private.notify_friend_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_name text;
begin
  if new.status <> 'pending' then
    return new;
  end if;

  select coalesce(nullif(trim(p.display_name), ''), nullif(p.username, ''), 'Someone')
  into actor_name
  from public.profiles p
  where p.id = new.sender_id;

  insert into public.notifications (
    user_id, actor_id, notification_type, title, description, entity_type, entity_id
  ) values (
    new.recipient_id,
    new.sender_id,
    'friend_request',
    coalesce(actor_name, 'Someone') || ' sent you a friend request',
    null,
    'friend_request',
    new.id
  );

  return new;
end;
$$;

revoke all on function private.notify_friend_request() from public;

create trigger friend_request_notification_created
after insert on public.friend_requests
for each row execute function private.notify_friend_request();

create or replace function private.notify_conversation_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_name text;
  preview text;
begin
  if new.message_type = 'system' then
    return new;
  end if;

  select coalesce(nullif(trim(p.display_name), ''), nullif(p.username, ''), 'Someone')
  into actor_name
  from public.profiles p
  where p.id = new.sender_id;

  preview := coalesce(
    nullif(trim(new.body), ''),
    case new.message_type
      when 'image' then 'Shared a photo'
      when 'video' then 'Shared a video'
      when 'audio' then 'Sent a voice message'
      when 'file' then 'Shared a file'
      else 'Sent a message'
    end
  );

  insert into public.notifications (
    user_id, actor_id, notification_type, title, description, entity_type, entity_id
  )
  select
    cm.user_id,
    new.sender_id,
    'message',
    coalesce(actor_name, 'Someone') || ' sent you a message',
    left(preview, 500),
    'conversation',
    new.conversation_id
  from public.conversation_members cm
  where cm.conversation_id = new.conversation_id
    and cm.user_id <> new.sender_id;

  return new;
end;
$$;

revoke all on function private.notify_conversation_message() from public;

create trigger conversation_message_notification_created
after insert on public.messages
for each row execute function private.notify_conversation_message();

create or replace function private.notify_group_member_added()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  group_creator uuid;
  actor_id uuid;
  actor_name text;
begin
  if new.role <> 'member' then
    return new;
  end if;

  select c.created_by into group_creator
  from public.conversations c
  where c.id = new.conversation_id
    and c.type = 'group';

  if group_creator is null or group_creator = new.user_id then
    return new;
  end if;

  actor_id := coalesce((select auth.uid()), group_creator);
  select coalesce(nullif(trim(p.display_name), ''), nullif(p.username, ''), 'Someone')
  into actor_name
  from public.profiles p
  where p.id = actor_id;

  insert into public.notifications (
    user_id, actor_id, notification_type, title, description, entity_type, entity_id
  ) values (
    new.user_id,
    actor_id,
    'group_invite',
    coalesce(actor_name, 'Someone') || ' added you to a group',
    null,
    'conversation',
    new.conversation_id
  );

  return new;
end;
$$;

revoke all on function private.notify_group_member_added() from public;

create trigger group_member_notification_created
after insert on public.conversation_members
for each row execute function private.notify_group_member_added();

create or replace function private.notify_call_participant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  call_row public.calls%rowtype;
  actor_name text;
begin
  select * into call_row
  from public.calls c
  where c.id = new.call_id;

  if not found or new.user_id = call_row.initiated_by then
    return new;
  end if;

  select coalesce(nullif(trim(p.display_name), ''), nullif(p.username, ''), 'Someone')
  into actor_name
  from public.profiles p
  where p.id = call_row.initiated_by;

  insert into public.notifications (
    user_id, actor_id, notification_type, title, description, entity_type, entity_id
  ) values (
    new.user_id,
    call_row.initiated_by,
    'call',
    'Incoming ' || call_row.call_type || ' call',
    coalesce(actor_name, 'Someone') || ' is calling you',
    'call',
    call_row.id
  );

  return new;
end;
$$;

revoke all on function private.notify_call_participant() from public;

create trigger call_participant_notification_created
after insert on public.call_participants
for each row execute function private.notify_call_participant();

create or replace function private.notify_missed_call()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_name text;
begin
  if new.status <> 'missed' or old.status = 'missed' then
    return new;
  end if;

  select coalesce(nullif(trim(p.display_name), ''), nullif(p.username, ''), 'Someone')
  into actor_name
  from public.profiles p
  where p.id = new.initiated_by;

  insert into public.notifications (
    user_id, actor_id, notification_type, title, description, entity_type, entity_id
  )
  select
    cp.user_id,
    new.initiated_by,
    'missed_call',
    'Missed ' || new.call_type || ' call',
    'You missed a call from ' || coalesce(actor_name, 'someone'),
    'call',
    new.id
  from public.call_participants cp
  where cp.call_id = new.id
    and cp.user_id <> new.initiated_by;

  return new;
end;
$$;

revoke all on function private.notify_missed_call() from public;

create trigger missed_call_notification_created
after update of status on public.calls
for each row execute function private.notify_missed_call();

commit;
