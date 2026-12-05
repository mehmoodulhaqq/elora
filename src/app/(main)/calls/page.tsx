
/* ==========================================
   ELORA — CALLS PAGE
   File #61
   ========================================== */

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import Calls, {
  type CallContact,
  type CallHistoryItem,
} from "@/components/calls";


// ==========================================
// 1. CALLS PAGE
// ==========================================

export default async function CallsPage() {
  const supabase = await createClient();


  // ========================================
  // 2. AUTHENTICATE USER
  // ========================================

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/welcome");
  }


  // ========================================
  // 3. LOAD USER'S CALL PARTICIPATION
  // ========================================

  const {
    data: participationRows,
    error: participationError,
  } = await supabase
    .from("call_participants")
    .select("call_id")
    .eq("user_id", user.id)
    .limit(100);

  if (participationError) {
    console.error(
      "Call participation query failed:",
      participationError,
    );

    return (
      <Calls
        currentUserId={user.id}
        contacts={[]}
        history={[]}
        loadError="Your call history could not be loaded."
      />
    );
  }

  const callIds = [
    ...new Set(
      (participationRows ?? []).map(
        (row) => row.call_id,
      ),
    ),
  ];


  // ========================================
  // 4. LOAD CALL RECORDS
  // ========================================

  const {
    data: callRows,
    error: callsError,
  } = callIds.length
    ? await supabase
        .from("calls")
        .select(
          "id, conversation_id, initiated_by, call_type, status, started_at, ended_at, created_at",
        )
        .in("id", callIds)
        .order("created_at", {
          ascending: false,
        })
        .limit(50)
    : { data: [], error: null };

  if (callsError) {
    console.error(
      "Call history query failed:",
      callsError,
    );
  }


  // ========================================
  // 5. LOAD CALL PARTICIPANTS
  // ========================================

  const {
    data: allParticipants,
    error: participantsError,
  } = callIds.length
    ? await supabase
        .from("call_participants")
        .select(
          "call_id, user_id, joined_at, left_at",
        )
        .in("call_id", callIds)
    : { data: [], error: null };

  if (participantsError) {
    console.error(
      "Call participants query failed:",
      participantsError,
    );
  }


  // ========================================
  // 6. LOAD PARTICIPANT PROFILES
  // ========================================

  const otherUserIds = [
    ...new Set(
      (allParticipants ?? [])
        .filter(
          (participant) =>
            participant.user_id !== user.id,
        )
        .map((participant) => participant.user_id),
    ),
  ];

  const {
    data: callProfiles,
    error: callProfilesError,
  } = otherUserIds.length
    ? await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", otherUserIds)
    : { data: [], error: null };

  if (callProfilesError) {
    console.error(
      "Call profile query failed:",
      callProfilesError,
    );
  }

  const callProfileMap = new Map(
    (callProfiles ?? []).map((profile) => [
      profile.id,
      profile,
    ]),
  );


  // ========================================
  // 7. BUILD CALL HISTORY
  // ========================================

  const history: CallHistoryItem[] = (
    callRows ?? []
  ).map((call) => {
    const participants = (
      allParticipants ?? []
    ).filter(
      (participant) =>
        participant.call_id === call.id,
    );

    const peer = participants.find(
      (participant) =>
        participant.user_id !== user.id,
    );

    const peerProfile = peer
      ? callProfileMap.get(peer.user_id)
      : null;

    const peerName =
      peerProfile?.display_name ||
      (peerProfile?.username
        ? `@${peerProfile.username}`
        : "Unknown user");

    return {
      id: call.id,
      conversationId: call.conversation_id,
      initiatorId: call.initiated_by,
      callType: call.call_type,
      status: call.status,
      createdAt: call.created_at,
      startedAt: call.started_at,
      endedAt: call.ended_at,
      peerId: peer?.user_id ?? null,
      peerName,
    };
  });


  // ========================================
  // 8. LOAD DIRECT CONVERSATIONS
  // ========================================

  const {
    data: myMemberships,
    error: membershipsError,
  } = await supabase
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", user.id);

  if (membershipsError) {
    console.error(
      "Call contacts membership query failed:",
      membershipsError,
    );
  }

  const conversationIds = [
    ...new Set(
      (myMemberships ?? []).map(
        (membership) => membership.conversation_id,
      ),
    ),
  ];

  const {
    data: directConversations,
    error: conversationsError,
  } = conversationIds.length
    ? await supabase
        .from("conversations")
        .select("id")
        .in("id", conversationIds)
        .eq("type", "direct")
    : { data: [], error: null };

  if (conversationsError) {
    console.error(
      "Direct conversations query failed:",
      conversationsError,
    );
  }

  const directConversationIds = (
    directConversations ?? []
  ).map((conversation) => conversation.id);


  // ========================================
  // 9. LOAD DIRECT CONVERSATION MEMBERS
  // ========================================

  const {
    data: directMembers,
    error: directMembersError,
  } = directConversationIds.length
    ? await supabase
        .from("conversation_members")
        .select("conversation_id, user_id")
        .in("conversation_id", directConversationIds)
    : { data: [], error: null };

  if (directMembersError) {
    console.error(
      "Direct conversation members query failed:",
      directMembersError,
    );
  }


  // ========================================
  // 10. LOAD CONTACT PROFILES
  // ========================================

  const contactsById = new Map<
    string,
    {
      conversationId: string;
      userId: string;
    }
  >();

  for (const member of directMembers ?? []) {
    if (member.user_id === user.id) {
      continue;
    }

    contactsById.set(member.user_id, {
      conversationId: member.conversation_id,
      userId: member.user_id,
    });
  }

  const contactIds = [
    ...contactsById.keys(),
  ];

  const {
    data: contactProfiles,
    error: contactProfilesError,
  } = contactIds.length
    ? await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", contactIds)
    : { data: [], error: null };

  if (contactProfilesError) {
    console.error(
      "Call contacts profile query failed:",
      contactProfilesError,
    );
  }


  // ========================================
  // 11. PREPARE CONTACTS
  // ========================================

  const contacts: CallContact[] = (
    contactProfiles ?? []
  ).map((profile) => {
    const conversation = contactsById.get(
      profile.id,
    );

    return {
      userId: profile.id,
      conversationId:
        conversation?.conversationId ?? "",
      displayName:
        profile.display_name ||
        (profile.username
          ? `@${profile.username}`
          : "Elora user"),
      username: profile.username,
    };
  }).filter(
    (contact) => Boolean(contact.conversationId),
  );


  // ========================================
  // 12. RENDER
  // ========================================

  return (
    <Calls
      currentUserId={user.id}
      contacts={contacts}
      history={history}
    />
  );
}
