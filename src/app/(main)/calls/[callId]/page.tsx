
/* ==========================================
   ELORA — INDIVIDUAL CALL PAGE
   File #62
   ========================================== */

import { notFound, redirect } from "next/navigation";

import Calls, {
  type ActiveCall,
} from "@/components/calls";

import { createClient } from "@/lib/supabase/server";

import { isValidUuid } from "@/lib/security";


// ==========================================
// 1. PAGE PROPS
// ==========================================

interface CallPageProps {
  params: Promise<{
    callId: string;
  }>;
}


// ==========================================
// 2. CALL PAGE
// ==========================================

export default async function CallPage({
  params,
}: CallPageProps) {
  const { callId } = await params;


  // ========================================
  // 3. VALIDATE CALL ID
  // ========================================

  if (!isValidUuid(callId)) {
    notFound();
  }


  // ========================================
  // 4. AUTHENTICATE USER
  // ========================================

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/welcome");
  }


  // ========================================
  // 5. VERIFY CALL PARTICIPATION
  // ========================================

  const {
    data: participation,
    error: participationError,
  } = await supabase
    .from("call_participants")
    .select("call_id, user_id, joined_at, left_at")
    .eq("call_id", callId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (participationError || !participation) {
    notFound();
  }


  // ========================================
  // 6. LOAD CALL
  // ========================================

  const {
    data: call,
    error: callError,
  } = await supabase
    .from("calls")
    .select(
      "id, conversation_id, initiated_by, call_type, status, started_at, ended_at, created_at",
    )
    .eq("id", callId)
    .maybeSingle();

  if (callError || !call) {
    notFound();
  }


  // ========================================
  // 7. LOAD PARTICIPANTS
  // ========================================

  const {
    data: participants,
    error: participantsError,
  } = await supabase
    .from("call_participants")
    .select("user_id, joined_at, left_at")
    .eq("call_id", callId);

  if (participantsError || !participants) {
    notFound();
  }

  const peer = participants.find(
    (participant) =>
      participant.user_id !== user.id,
  );

  if (!peer) {
    notFound();
  }


  // ========================================
  // 8. LOAD PEER PROFILE
  // ========================================

  const {
    data: peerProfile,
    error: peerProfileError,
  } = await supabase
    .from("profiles")
    .select("id, username, display_name")
    .eq("id", peer.user_id)
    .maybeSingle();

  if (peerProfileError) {
    console.error(
      "Call peer profile query failed:",
      peerProfileError,
    );
  }


  // ========================================
  // 9. PREPARE ACTIVE CALL
  // ========================================

  const activeCall: ActiveCall = {
    id: call.id,
    conversationId: call.conversation_id,
    initiatorId: call.initiated_by,
    callType: call.call_type,
    status: call.status,
    peerId: peer.user_id,
    peerName:
      peerProfile?.display_name ||
      (peerProfile?.username
        ? `@${peerProfile.username}`
        : "Elora user"),
  };


  // ========================================
  // 10. RENDER CALL INTERFACE
  // ========================================

  return (
    <Calls
      currentUserId={user.id}
      contacts={[]}
      history={[]}
      activeCall={activeCall}
    />
  );
}
