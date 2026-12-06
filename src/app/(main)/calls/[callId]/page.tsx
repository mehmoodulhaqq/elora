/* ==========================================
   ELORA — INDIVIDUAL CALL PAGE
   File #62
   ========================================== */

import { notFound, redirect } from "next/navigation";

import Calls, { type ActiveCall } from "@/components/calls";

import { createClient } from "@/lib/supabase/server";

import { isValidUuid } from "@/lib/security";

interface CallPageProps {
  params: Promise<{
    callId: string;
  }>;
}

export default async function CallPage({ params }: CallPageProps) {
  const { callId } = await params;

  if (!isValidUuid(callId)) {
    notFound();
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/welcome");
  }

  const { data: participation, error: participationError } = await supabase
    .from("call_participants")
    .select("call_id, user_id, joined_at, left_at")
    .eq("call_id", callId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (participationError || !participation) {
    notFound();
  }

  const { data: call, error: callError } = await supabase
    .from("calls")
    .select(
      "id, conversation_id, initiated_by, call_type, status, started_at, ended_at, created_at",
    )
    .eq("id", callId)
    .maybeSingle();

  if (callError || !call) {
    notFound();
  }

  const { data: participants, error: participantsError } = await supabase
    .from("call_participants")
    .select("user_id, joined_at, left_at")
    .eq("call_id", callId);

  if (participantsError || !participants) {
    notFound();
  }

  const peer = participants.find(
    (participant) => participant.user_id !== user.id,
  );

  if (!peer) {
    notFound();
  }

  const { data: peerProfile, error: peerProfileError } = await supabase
    .from("profiles")
    .select("id, username, display_name")
    .eq("id", peer.user_id)
    .maybeSingle();

  if (peerProfileError) {
    console.error("Call peer profile query failed:", peerProfileError);
  }

  const activeCall: ActiveCall = {
    id: call.id,
    conversationId: call.conversation_id,
    initiatorId: call.initiated_by,
    callType: call.call_type,
    status: call.status,
    peerId: peer.user_id,
    peerName:
      peerProfile?.display_name ||
      (peerProfile?.username ? `@${peerProfile.username}` : "Elora user"),
  };

  return (
    <Calls
      currentUserId={user.id}
      contacts={[]}
      history={[]}
      activeCall={activeCall}
    />
  );
}