
/* ============================================================
   ELORA — CALL REALTIME AUTHORIZATION
   Requires: Initial Database Schema

   Creates private Realtime Broadcast authorization
   for authenticated participants in active calls.

   Channel topic:
   elora-call:<call-uuid>
   ============================================================ */


/* ============================================================
   1. REMOVE PREVIOUS ELORA REALTIME POLICIES
   ============================================================ */

drop policy if exists
  "Call participants can receive call broadcasts"
on realtime.messages;

drop policy if exists
  "Call participants can send call broadcasts"
on realtime.messages;


/* ============================================================
   2. RECEIVE BROADCASTS

   A user can receive broadcasts only when:
   - The message is a Broadcast.
   - The topic matches an existing call.
   - The user is a registered participant.
   - The call is initiated, ringing, or active.
   ============================================================ */

create policy "Call participants can receive call broadcasts"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'

  and exists (
    select 1
    from public.calls c
    where realtime.topic() = 'elora-call:' || c.id::text

      and c.status in (
        'initiated',
        'ringing',
        'active'
      )

      and private.is_call_participant(c.id)
  )
);


/* ============================================================
   3. SEND BROADCASTS

   Apply the same authorization rules to outgoing broadcasts.
   ============================================================ */

create policy "Call participants can send call broadcasts"
on realtime.messages
for insert
to authenticated
with check (
  extension = 'broadcast'

  and exists (
    select 1
    from public.calls c
    where realtime.topic() = 'elora-call:' || c.id::text

      and c.status in (
        'initiated',
        'ringing',
        'active'
      )

      and private.is_call_participant(c.id)
  )
);


/* ============================================================
   END OF ELORA CALL REALTIME AUTHORIZATION
   ============================================================ */
