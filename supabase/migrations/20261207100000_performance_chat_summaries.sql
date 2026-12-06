/* ============================================================
   ELORA — CHAT LIST SUMMARY QUERY
   Returns one RLS-scoped summary per active chat for auth.uid().
   ============================================================ */

create index messages_unread_by_conversation_idx
  on public.messages (conversation_id, created_at)
  where deleted_at is null;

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
