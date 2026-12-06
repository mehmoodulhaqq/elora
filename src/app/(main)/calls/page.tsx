/* ==========================================
   ELORA — CALLS PAGE
   File #61
   ========================================== */

import { redirect } from "next/navigation";

import { getAuthContext } from "@/lib/supabase/auth";

import Calls, {
  type CallContact,
  type CallHistoryItem,
} from "@/components/calls";

export default async function CallsPage() {
  const { supabase, user, error: authError } = await getAuthContext();

  if (authError || !user) {
    redirect("/welcome");
  }

  const { data: participationRows, error: participationError } =
    await supabase
      .from("call_participants")
      .select("call_id")
      .eq("user_id", user.id)
      .limit(100);

  if (participationError) {
    console.error("Call participation query failed:", participationError);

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
    ...new Set((participationRows ?? []).map((row) => row.call_id)),
  ];

  const [callResult, participantsResult, membershipsResult] =
    await Promise.all([
      callIds.length
        ? supabase
            .from("calls")
            .select(
              "id, conversation_id, initiated_by, call_type, status, started_at, ended_at, created_at",
            )
            .in("id", callIds)
            .order("created_at", { ascending: false })
            .limit(50)
        : Promise.resolve({ data: [], error: null }),
      callIds.length
        ? supabase
            .from("call_participants")
            .select("call_id, user_id, joined_at, left_at")
            .in("call_id", callIds)
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("conversation_members")
        .select("conversation_id")
        .eq("user_id", user.id),
    ]);

  const { data: callRows, error: callsError } = callResult;

  if (callsError) {
    console.error("Call history query failed:", callsError);
  }

  const { data: allParticipants, error: participantsError } = participantsResult;

  if (participantsError) {
    console.error("Call participants query failed:", participantsError);
  }

  const otherUserIds = [
    ...new Set(
      (allParticipants ?? [])
        .filter((participant) => participant.user_id !== user.id)
        .map((participant) => participant.user_id),
    ),
  ];

  const { data: myMemberships, error: membershipsError } = membershipsResult;

  if (membershipsError) {
    console.error("Call contacts membership query failed:", membershipsError);
  }

  const conversationIds = [
    ...new Set(
      (myMemberships ?? []).map((membership) => membership.conversation_id),
    ),
  ];

  const [callProfilesResult, directConversationsResult] = await Promise.all([
    otherUserIds.length
      ? supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", otherUserIds)
      : Promise.resolve({ data: [], error: null }),
    conversationIds.length
      ? supabase
          .from("conversations")
          .select("id")
          .in("id", conversationIds)
          .eq("type", "direct")
      : Promise.resolve({ data: [], error: null }),
  ]);

  const { data: callProfiles, error: callProfilesError } = callProfilesResult;

  if (callProfilesError) {
    console.error("Call profile query failed:", callProfilesError);
  }

  const callProfileMap = new Map(
    (callProfiles ?? []).map((profile) => [profile.id, profile]),
  );

  const history: CallHistoryItem[] = (callRows ?? []).map((call) => {
    const participants = (allParticipants ?? []).filter(
      (participant) => participant.call_id === call.id,
    );

    const peer = participants.find(
      (participant) => participant.user_id !== user.id,
    );

    const peerProfile = peer ? callProfileMap.get(peer.user_id) : null;

    const peerName =
      peerProfile?.display_name ||
      (peerProfile?.username ? `@${peerProfile.username}` : "Unknown user");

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

  const { data: directConversations, error: conversationsError } =
    directConversationsResult;

  if (conversationsError) {
    console.error("Direct conversations query failed:", conversationsError);
  }

  const directConversationIds = (directConversations ?? []).map(
    (conversation) => conversation.id,
  );

  const { data: directMembers, error: directMembersError } =
    directConversationIds.length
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

  const contactIds = [...contactsById.keys()];

  const { data: contactProfiles, error: contactProfilesError } =
    contactIds.length
      ? await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", contactIds)
      : { data: [], error: null };

  if (contactProfilesError) {
    console.error("Call contacts profile query failed:", contactProfilesError);
  }

  const contacts: CallContact[] = (contactProfiles ?? [])
    .map((profile) => {
      const conversation = contactsById.get(profile.id);

      return {
        userId: profile.id,
        conversationId: conversation?.conversationId ?? "",
        displayName:
          profile.display_name ||
          (profile.username ? `@${profile.username}` : "Elora user"),
        username: profile.username,
      };
    })
    .filter((contact) => Boolean(contact.conversationId));

  return (
    <Calls currentUserId={user.id} contacts={contacts} history={history} />
  );
}
