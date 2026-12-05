
/* ==========================================
   ELORA — CALL REALTIME SECURITY
   Additional migration for WebRTC signaling
   ========================================== */

-- Only members of a direct conversation can
-- initiate calls in that conversation.

drop policy if exists "Users can initiate calls"
on public.calls;

create policy "Conversation members can initiate calls"
on public.calls
for insert
to authenticated
with check (
  initiated_by = (select auth.uid())
  and conversation_id is not null
  and private.is_conversation_member(conversation_id)
);


-- Only the call initiator can register participants,
-- and every participant must belong to the conversation.

drop policy if exists "Users can join calls"
on public.call_participants;

create policy "Initiators can register conversation participants"
on public.call_participants
for insert
to authenticated
with check (
  exists (
    select 1
    from public.calls c
    where c.id = call_id
      and c.initiated_by = (select auth.uid())
      and c.conversation_id is not null
      and private.is_conversation_member(c.conversation_id)
      and exists (
        select 1
        from public.conversation_members cm
        where cm.conversation_id = c.conversation_id
          and cm.user_id = call_participants.user_id
      )
  )
);


-- Only registered call participants can receive
-- private Broadcast messages for that call.

create policy "Call participants can receive private broadcasts"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and exists (
    select 1
    from public.call_participants cp
    where cp.call_id::text =
      split_part(realtime.topic(), ':', 2)
      and cp.user_id = (select auth.uid())
  )
);


-- Only registered call participants can send
-- private Broadcast messages for that call.

create policy "Call participants can send private broadcasts"
on realtime.messages
for insert
to authenticated
with check (
  extension = 'broadcast'
  and exists (
    select 1
    from public.call_participants cp
    where cp.call_id::text =
      split_part(realtime.topic(), ':', 2)
      and cp.user_id = (select auth.uid())
  )
);
