"use client";

/* ==========================================
   ELORA — CALLING INTERFACE
   File #63
   ========================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  ArrowLeft,
  Clock3,
  LoaderCircle,
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  PhoneOutgoing,
  RefreshCw,
  UserRound,
  Video,
  VideoOff,
  Sparkles,
  Wifi,
} from "lucide-react";

import type { CallStatus, CallType } from "@/types";
import { createClient } from "@/lib/supabase/client";

import {
  addLocalTracks,
  addRemoteIceCandidate,
  applyCallAnswer,
  closePeerConnection,
  createCallAnswer,
  createCallOffer,
  createPeerConnection,
  getLocalMedia,
  isWebRtcSupported,
  stopMediaStream,
} from "@/lib/webrtc";

import type { RealtimeChannel } from "@supabase/supabase-js";

// ==========================================
// 1. PUBLIC TYPES
// ==========================================

export interface CallContact {
  userId: string;
  conversationId: string;
  displayName: string;
  username: string | null;
}

export interface CallHistoryItem {
  id: string;
  conversationId: string | null;
  initiatorId: string;
  callType: CallType;
  status: CallStatus;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  peerId: string | null;
  peerName: string;
}

export interface ActiveCall {
  id: string;
  conversationId: string | null;
  initiatorId: string;
  callType: CallType;
  status: CallStatus;
  peerId: string;
  peerName: string;
}

interface CallsProps {
  currentUserId: string;
  contacts: CallContact[];
  history: CallHistoryItem[];
  activeCall?: ActiveCall;
  loadError?: string;
}

// ==========================================
// 2. SIGNALING TYPES
// ==========================================

type CallSignalKind = "ready" | "offer" | "answer" | "ice" | "ended";

interface CallSignal {
  from: string;
  kind: CallSignalKind;
  data?: unknown;
}

interface IceData {
  candidate: RTCIceCandidateInit;
}

// ==========================================
// 3. HELPERS
// ==========================================

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "E"
  );
}

function formatCallDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function getCallStatusLabel(status: CallStatus): string {
  const labels: Record<CallStatus, string> = {
    initiated: "Starting",
    ringing: "Ringing",
    active: "Connected",
    ended: "Ended",
    missed: "Missed",
    rejected: "Declined",
    failed: "Failed",
  };

  return labels[status];
}

function isTerminalCallStatus(status: CallStatus): boolean {
  return (
    status === "ended" ||
    status === "missed" ||
    status === "rejected" ||
    status === "failed"
  );
}

// ==========================================
// 4. MAIN COMPONENT
// ==========================================

export default function Calls({
  currentUserId,
  contacts,
  history,
  activeCall,
  loadError,
}: CallsProps) {
  const router = useRouter();

  const [startingCall, setStartingCall] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [selectedContact, setSelectedContact] = useState<string | null>(null);
  const [callType, setCallType] = useState<CallType>("video");

  // ========================================
  // 5. REFRESH INCOMING CALLS
  // ========================================

  useEffect(() => {
    if (activeCall) {
      return;
    }

    const supabase = createClient();

    const channel = supabase
      .channel(`elora:user:${currentUserId}:call-invitations`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "call_participants",
          filter: `user_id=eq.${currentUserId}`,
        },
        () => {
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeCall, currentUserId, router]);

  // ========================================
  // 6. START A CALL
  // ========================================

  async function startCall(contact: CallContact, type: CallType) {
    if (startingCall) {
      return;
    }

    setStartingCall(true);
    setStartError(null);
    setSelectedContact(contact.userId);

    const supabase = createClient();

    try {
      const { data: members, error: membersError } = await supabase
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", contact.conversationId)
        .in("user_id", [currentUserId, contact.userId]);

      if (
        membersError ||
        !members ||
        new Set(members.map((member) => member.user_id)).size !== 2
      ) {
        throw new Error(
          "This conversation is no longer available for calling.",
        );
      }

      const { data: call, error: callError } = await supabase
        .from("calls")
        .insert({
          conversation_id: contact.conversationId,
          initiated_by: currentUserId,
          call_type: type,
          status: "ringing",
        })
        .select("id")
        .single();

      if (callError || !call) {
        throw new Error("The call could not be started. Please try again.");
      }

      const { error: participantError } = await supabase
        .from("call_participants")
        .insert([
          {
            call_id: call.id,
            user_id: currentUserId,
            joined_at: new Date().toISOString(),
          },
          {
            call_id: call.id,
            user_id: contact.userId,
            joined_at: null,
          },
        ]);

      if (participantError) {
        console.error("Call participant creation failed:", participantError);

        await supabase
          .from("calls")
          .update({
            status: "failed",
            ended_at: new Date().toISOString(),
          })
          .eq("id", call.id)
          .eq("initiated_by", currentUserId);

        throw new Error("The call invitation could not be delivered.");
      }

      router.push(`/calls/${call.id}`);
    } catch (error) {
      setStartError(
        error instanceof Error
          ? error.message
          : "The call could not be started.",
      );

      setStartingCall(false);
      setSelectedContact(null);
    }
  }

  // ========================================
  // 7. CALL ROOM
  // ========================================

  if (activeCall) {
    return <CallRoom currentUserId={currentUserId} call={activeCall} />;
  }

  // ========================================
  // 8. CALLS DIRECTORY
  // ========================================

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Page heading */}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            <span className="h-px w-6 bg-primary" />
            Stay close
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Calls
          </h1>

          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            A little more personal than a message. Catch up with the people
            who matter.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-emerald-500" />
          Audio and video calling
        </div>
      </header>

      {/* Errors */}

      {(loadError || startError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{startError ?? loadError}</p>
        </div>
      )}

      {/* Start a call hero */}

      <section className="relative overflow-hidden rounded-[28px] border border-primary/15 bg-gradient-to-br from-primary/15 via-rose-500/[0.07] to-surface p-5 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-rose-400/10 blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <div>
            <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-primary/15 bg-background/70 text-primary shadow-sm">
              <PhoneOutgoing size={21} />
            </div>

            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Make a connection
            </p>

            <h2 className="mt-2 max-w-sm text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Good conversations deserve a call.
            </h2>

            <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
              Choose someone you have a direct conversation with and start
              talking.
            </p>

            <div className="mt-6 inline-flex rounded-2xl border border-border/70 bg-background/75 p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setCallType("audio")}
                aria-pressed={callType === "audio"}
                className={[
                  "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all",
                  callType === "audio"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                <Phone size={16} />
                Audio
              </button>

              <button
                type="button"
                onClick={() => setCallType("video")}
                aria-pressed={callType === "video"}
                className={[
                  "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all",
                  callType === "video"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                <Video size={16} />
                Video
              </button>
            </div>
          </div>

          {/* Contacts */}

          <div className="relative rounded-3xl border border-border/70 bg-background/80 p-4 shadow-sm backdrop-blur-xl sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Your people
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {contacts.length}{" "}
                  {contacts.length === 1 ? "contact" : "contacts"} available
                </p>
              </div>

              <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <UserRound size={17} />
              </div>
            </div>

            {contacts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface/70 px-5 py-9 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <UserRound size={21} />
                </div>

                <p className="mt-4 text-sm font-semibold text-foreground">
                  No contacts to call yet
                </p>

                <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-muted-foreground">
                  Start a direct conversation first. Your contacts will appear
                  here.
                </p>
              </div>
            ) : (
              <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                {contacts.map((contact) => {
                  const isSelected = selectedContact === contact.userId;

                  return (
                    <div
                      key={contact.userId}
                      className="group flex items-center gap-3 rounded-2xl border border-transparent p-3 transition-all hover:border-border hover:bg-surface"
                    >
                      <div className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-rose-300/20 text-sm font-semibold text-primary ring-1 ring-primary/10">
                        {getInitials(contact.displayName)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {contact.displayName}
                        </p>

                        {contact.username && (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            @{contact.username}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void startCall(contact, callType)}
                        disabled={startingCall}
                        aria-label={`Start ${callType} call with ${contact.displayName}`}
                        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-all hover:scale-105 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {startingCall && isSelected ? (
                          <LoaderCircle size={17} className="animate-spin" />
                        ) : callType === "video" ? (
                          <Video size={17} />
                        ) : (
                          <Phone size={17} />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {startingCall && (
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Preparing your call…
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Recent calls */}

      <section className="overflow-hidden rounded-[26px] border border-border bg-surface">
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-5 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <Clock3 size={16} className="text-primary" />
              <h2 className="text-base font-semibold text-foreground">
                Recent calls
              </h2>
            </div>

            <p className="mt-1 text-xs text-muted-foreground">
              Your calling history, all in one place.
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.refresh()}
            aria-label="Refresh call history"
            title="Refresh"
            className="flex size-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <RefreshCw size={16} />
          </button>
        </div>

        {history.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Phone size={23} />
            </div>

            <h3 className="mt-4 text-sm font-semibold text-foreground">
              Your story starts here
            </h3>

            <p className="mt-1 text-xs text-muted-foreground">
              Calls you make or receive will show up here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {history.map((call) => {
              const outgoing = call.initiatorId === currentUserId;
              const incoming = !outgoing && call.status === "ringing";

              const canJoin =
                call.status === "ringing" ||
                call.status === "initiated" ||
                call.status === "active";

              const missed = call.status === "missed";
              const failed =
                call.status === "failed" || call.status === "rejected";

              return (
                <div
                  key={call.id}
                  className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-surface-muted/50 sm:px-6"
                >
                  <div className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-rose-300/15 text-sm font-semibold text-primary">
                    {getInitials(call.peerName)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {call.peerName}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      {incoming ? (
                        <PhoneIncoming size={13} className="text-primary" />
                      ) : outgoing ? (
                        <PhoneOutgoing
                          size={13}
                          className={missed || failed ? "text-destructive" : ""}
                        />
                      ) : (
                        <PhoneIncoming size={13} />
                      )}

                      <span
                        className={
                          missed || failed
                            ? "text-destructive"
                            : call.status === "active"
                              ? "text-emerald-600"
                              : ""
                        }
                      >
                        {getCallStatusLabel(call.status)}
                      </span>

                      <span className="text-border">·</span>

                      {call.callType === "video" ? (
                        <Video size={13} />
                      ) : (
                        <Phone size={13} />
                      )}

                      <span>
                        {call.callType === "video" ? "Video" : "Audio"}
                      </span>

                      <span className="text-border">·</span>
                      <span>{formatCallDate(call.createdAt)}</span>
                    </div>
                  </div>

                  {canJoin && (
                    <button
                      type="button"
                      onClick={() => router.push(`/calls/${call.id}`)}
                      className="rounded-xl border border-primary/20 bg-primary/10 px-4 py-2.5 text-xs font-semibold text-primary transition-all hover:bg-primary hover:text-primary-foreground"
                    >
                      {incoming ? "Join call" : "Open"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

// ==========================================
// 9. CALL ROOM COMPONENT
// ==========================================

interface CallRoomProps {
  currentUserId: string;
  call: ActiveCall;
}

function CallRoom({ currentUserId, call }: CallRoomProps) {
  const router = useRouter();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);

  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingSignalsRef = useRef<CallSignal[]>([]);

  const channelReadyRef = useRef(false);
  const offerSentRef = useRef(false);
  const mountedRef = useRef(false);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);

  const [isConnecting, setIsConnecting] = useState(true);

  const [connectionState, setConnectionState] =
    useState<RTCPeerConnectionState>("new");

  const [roomError, setRoomError] = useState<string | null>(null);
  const [isEnding, setIsEnding] = useState(false);

  const [callEnded, setCallEnded] = useState(
    isTerminalCallStatus(call.status),
  );

  const isInitiator = call.initiatorId === currentUserId;

  // ========================================
  // 10. SEND SIGNALING MESSAGE
  // ========================================

  const sendSignal = useCallback(
    async (kind: CallSignalKind, data?: unknown) => {
      const signal: CallSignal = {
        from: currentUserId,
        kind,
        data,
      };

      const channel = channelRef.current;

      if (!channel || !channelReadyRef.current) {
        pendingSignalsRef.current.push(signal);
        return;
      }

      const result = await channel.send({
        type: "broadcast",
        event: "signal",
        payload: signal,
      });

      if (result !== "ok") {
        console.error("Call signaling message failed:", result);
      }
    },
    [currentUserId],
  );

  // ========================================
  // 11. APPLY QUEUED ICE CANDIDATES
  // ========================================

  const applyPendingIce = useCallback(async (connection: RTCPeerConnection) => {
    const candidates = [...pendingIceRef.current];

    pendingIceRef.current = [];

    for (const candidate of candidates) {
      await addRemoteIceCandidate(connection, candidate);
    }
  }, []);

  // ========================================
  // 12. HANDLE INCOMING SIGNALS
  // ========================================

  const handleSignal = useCallback(
    async (signal: CallSignal) => {
      if (signal.from === currentUserId || !mountedRef.current) {
        return;
      }

      const connection = peerConnectionRef.current;

      if (signal.kind === "ended") {
        setCallEnded(true);
        setIsConnecting(false);

        if (isInitiator) {
          const supabase = createClient();

          await supabase
            .from("calls")
            .update({
              status: "ended",
              ended_at: new Date().toISOString(),
            })
            .eq("id", call.id)
            .eq("initiated_by", currentUserId);
        }

        return;
      }

      if (!connection) {
        return;
      }

      if (signal.kind === "ready" && isInitiator && !offerSentRef.current) {
        offerSentRef.current = true;

        const offer = await createCallOffer(connection);

        await sendSignal("offer", offer);

        return;
      }

      if (signal.kind === "offer" && !isInitiator) {
        const offer = signal.data as RTCSessionDescriptionInit;

        const answer = await createCallAnswer(connection, offer);

        await applyPendingIce(connection);

        await sendSignal("answer", answer);

        return;
      }

      if (signal.kind === "answer" && isInitiator) {
        const answer = signal.data as RTCSessionDescriptionInit;

        await applyCallAnswer(connection, answer);

        await applyPendingIce(connection);

        const supabase = createClient();

        await supabase
          .from("calls")
          .update({
            status: "active",
            started_at: new Date().toISOString(),
          })
          .eq("id", call.id)
          .eq("initiated_by", currentUserId);

        return;
      }

      if (signal.kind === "ice") {
        const iceData = signal.data as IceData;

        if (!iceData?.candidate) {
          return;
        }

        if (!connection.remoteDescription) {
          pendingIceRef.current.push(iceData.candidate);
        } else {
          await addRemoteIceCandidate(connection, iceData.candidate);
        }
      }
    },
    [applyPendingIce, call.id, currentUserId, isInitiator, sendSignal],
  );

  // ========================================
  // 13. INITIALIZE WEBRTC AND SIGNALING
  // ========================================

  useEffect(() => {
    let disposed = false;

    mountedRef.current = true;

    async function initializeCall() {
      if (isTerminalCallStatus(call.status)) {
        setCallEnded(true);
        setIsConnecting(false);
        return;
      }

      if (!isWebRtcSupported()) {
        setRoomError("Your browser does not support WebRTC calling.");
        setIsConnecting(false);
        return;
      }

      try {
        const stream = await getLocalMedia(call.callType);

        if (disposed) {
          stopMediaStream(stream);
          return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        const connection = createPeerConnection({
          onIceCandidate(candidate) {
            void sendSignal("ice", { candidate });
          },

          onTrack(event) {
            const incomingStream = event.streams[0];

            if (!incomingStream) {
              return;
            }

            remoteStreamRef.current = incomingStream;
            setRemoteStream(incomingStream);
          },

          onConnectionStateChange(state) {
            setConnectionState(state);

            if (state === "connected") {
              setIsConnecting(false);
              setRoomError(null);
            }

            if (state === "failed") {
              setRoomError(
                "The connection failed. Check your network and try again.",
              );
            }

            if (state === "disconnected") {
              setRoomError(
                "The connection was interrupted. Trying to reconnect...",
              );
            }

            if (state === "closed") {
              setCallEnded(true);
            }
          },
        });

        peerConnectionRef.current = connection;

        addLocalTracks(connection, stream);

        if (!isInitiator) {
          const supabase = createClient();

          const { error: joinError } = await supabase
            .from("call_participants")
            .update({
              joined_at: new Date().toISOString(),
            })
            .eq("call_id", call.id)
            .eq("user_id", currentUserId);

          if (joinError) {
            throw new Error("You could not join this call.");
          }
        }

        const supabase = createClient();

        const channel = supabase.channel(`elora-call:${call.id}`, {
          config: {
            private: true,
            broadcast: {
              self: false,
            },
          },
        });

        channelRef.current = channel;

        channel.on(
          "broadcast",
          { event: "signal" },
          ({ payload }) => {
            const signal = payload as CallSignal;

            void handleSignal(signal).catch((error: unknown) => {
              console.error("Call signal handling failed:", error);
              setRoomError("A call connection error occurred.");
            });
          },
        );

        channel.subscribe(async (status) => {
          if (disposed) {
            return;
          }

          if (status === "SUBSCRIBED") {
            channelReadyRef.current = true;

            const queued = [...pendingSignalsRef.current];

            pendingSignalsRef.current = [];

            for (const signal of queued) {
              await channel.send({
                type: "broadcast",
                event: "signal",
                payload: signal,
              });
            }

            await sendSignal("ready");
          }

          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setRoomError(
              "Secure call signaling could not connect. Check your Realtime configuration.",
            );
          }
        });
      } catch (error) {
        console.error("Call initialization failed:", error);

        if (!disposed) {
          setRoomError(
            error instanceof Error
              ? error.message
              : "The call could not be initialized.",
          );

          setIsConnecting(false);

          if (isInitiator) {
            const supabase = createClient();

            await supabase
              .from("calls")
              .update({
                status: "failed",
                ended_at: new Date().toISOString(),
              })
              .eq("id", call.id)
              .eq("initiated_by", currentUserId);
          }
        }
      }
    }

    void initializeCall();

    return () => {
      disposed = true;
      mountedRef.current = false;
      channelReadyRef.current = false;

      const channel = channelRef.current;
      channelRef.current = null;

      if (channel) {
        void createClient().removeChannel(channel);
      }

      closePeerConnection(peerConnectionRef.current);
      peerConnectionRef.current = null;

      stopMediaStream(localStreamRef.current);
      localStreamRef.current = null;

      stopMediaStream(remoteStreamRef.current);
      remoteStreamRef.current = null;

      pendingIceRef.current = [];
      pendingSignalsRef.current = [];
    };
  }, [
    call.callType,
    call.id,
    call.status,
    currentUserId,
    handleSignal,
    isInitiator,
    sendSignal,
  ]);

  // ========================================
  // 14. ATTACH LOCAL VIDEO
  // ========================================

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // ========================================
  // 15. ATTACH REMOTE VIDEO
  // ========================================

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // ========================================
  // 16. TOGGLE MICROPHONE
  // ========================================

  function toggleMicrophone() {
    const stream = localStreamRef.current;

    if (!stream) {
      return;
    }

    const nextMuted = !isMuted;

    for (const track of stream.getAudioTracks()) {
      track.enabled = !nextMuted;
    }

    setIsMuted(nextMuted);
  }

  // ========================================
  // 17. TOGGLE CAMERA
  // ========================================

  function toggleCamera() {
    const stream = localStreamRef.current;

    if (!stream || call.callType !== "video") {
      return;
    }

    const nextCameraOff = !isCameraOff;

    for (const track of stream.getVideoTracks()) {
      track.enabled = !nextCameraOff;
    }

    setIsCameraOff(nextCameraOff);
  }

  // ========================================
  // 18. END CALL
  // ========================================

  async function endCall() {
    if (isEnding) {
      return;
    }

    setIsEnding(true);

    await sendSignal("ended");

    const supabase = createClient();
    const now = new Date().toISOString();

    const { error: participantError } = await supabase
      .from("call_participants")
      .update({ left_at: now })
      .eq("call_id", call.id)
      .eq("user_id", currentUserId);

    if (participantError) {
      console.error("Call participant exit update failed:", participantError);
    }

    if (isInitiator) {
      const { error: callUpdateError } = await supabase
        .from("calls")
        .update({
          status: "ended",
          ended_at: now,
        })
        .eq("id", call.id)
        .eq("initiated_by", currentUserId);

      if (callUpdateError) {
        console.error("Call end update failed:", callUpdateError);
      }
    }

    setCallEnded(true);
    setIsConnecting(false);

    closePeerConnection(peerConnectionRef.current);
    stopMediaStream(localStreamRef.current);
    stopMediaStream(remoteStreamRef.current);

    router.push("/calls");
    router.refresh();
  }

  // ========================================
  // 19. TERMINATED CALL SCREEN
  // ========================================

  if (callEnded) {
    return (
      <div className="relative flex min-h-[75vh] items-center justify-center overflow-hidden bg-background px-4 py-12">
        <div className="pointer-events-none absolute left-1/2 top-1/2 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[100px]" />

        <div className="relative w-full max-w-md rounded-[32px] border border-border bg-surface p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex size-20 items-center justify-center rounded-[26px] bg-primary/10 text-primary ring-1 ring-primary/10">
            <PhoneOff size={30} />
          </div>

          <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            Conversation complete
          </p>

          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
            Call ended
          </h1>

          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Your call with {call.peerName} has ended.
          </p>

          <button
            type="button"
            onClick={() => router.push("/calls")}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-90"
          >
            <ArrowLeft size={17} />
            Back to calls
          </button>
        </div>
      </div>
    );
  }

  // ========================================
  // 20. ACTIVE CALL SCREEN
  // ========================================

  const isConnected = connectionState === "connected";

  return (
    <div className="relative flex min-h-[calc(100dvh-68px)] flex-col overflow-hidden bg-[#160f15] text-white">
      {/* Ambient background */}

      <div className="pointer-events-none absolute -left-40 top-0 size-[480px] rounded-full bg-rose-500/10 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 size-[520px] rounded-full bg-fuchsia-900/20 blur-[140px]" />

      {/* Call header */}

      <header className="relative z-20 flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-4 sm:px-7">
        <button
          type="button"
          onClick={() => router.push("/calls")}
          aria-label="Back to calls"
          className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft size={18} />
        </button>

        <div className="min-w-0 text-center">
          <h1 className="truncate text-sm font-semibold text-white">
            {call.peerName}
          </h1>

          <p className="mt-1 text-[11px] tracking-wide text-white/45">
            {call.callType === "video" ? "Video call" : "Audio call"}
          </p>
        </div>

        <div className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-white/60">
          {call.callType === "video" ? (
            <Video size={18} />
          ) : (
            <Phone size={18} />
          )}
        </div>
      </header>

      {/* Media stage */}

      <main className="relative z-10 flex min-h-[420px] flex-1 items-center justify-center p-3 sm:p-6">
        <div className="relative flex h-full min-h-[420px] w-full max-w-6xl items-center justify-center overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#2b1925] via-[#1d121b] to-[#120e14] shadow-2xl shadow-black/20 sm:min-h-[520px]">
          {/* Remote video */}

          {call.callType === "video" && remoteStream && (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="absolute inset-0 size-full object-cover"
            />
          )}

          {/* Remote participant avatar */}

          {(!remoteStream || call.callType === "audio") && (
            <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
              <div className="relative">
                <div className="absolute -inset-5 rounded-full bg-primary/20 blur-2xl" />

                <div className="relative flex size-28 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-rose-300/25 to-primary/20 text-3xl font-semibold text-white shadow-xl ring-8 ring-white/[0.03] sm:size-36 sm:text-4xl">
                  {getInitials(call.peerName)}
                </div>

                {isConnected && (
                  <span className="absolute bottom-1 right-1 size-4 rounded-full border-[3px] border-[#21151f] bg-emerald-400" />
                )}
              </div>

              <h2 className="mt-7 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                {call.peerName}
              </h2>

              <p className="mt-2 flex items-center gap-2 text-sm text-white/55">
                {isConnecting && (
                  <LoaderCircle size={14} className="animate-spin" />
                )}
                {isConnected
                  ? "You're connected"
                  : "Waiting for the other participant…"}
              </p>
            </div>
          )}

          {/* Video waiting overlay */}

          {call.callType === "video" && !remoteStream && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#160f15]/35 text-center backdrop-blur-[2px]">
              <div className="flex size-20 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-2xl font-semibold text-white">
                {getInitials(call.peerName)}
              </div>

              <p className="mt-4 text-sm text-white/65">
                Waiting for {call.peerName}…
              </p>
            </div>
          )}

          {/* Local camera preview */}

          {call.callType === "video" && (
            <div className="absolute bottom-4 right-4 z-20 aspect-video w-28 overflow-hidden rounded-2xl border border-white/20 bg-[#21151f] shadow-2xl sm:bottom-6 sm:right-6 sm:w-52">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="size-full object-cover"
              />

              {isCameraOff && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#21151f] text-white/65">
                  <VideoOff size={21} />
                  <span className="text-[10px]">Camera off</span>
                </div>
              )}

              <div className="absolute bottom-2 left-2 rounded-md bg-black/40 px-2 py-1 text-[10px] text-white/80 backdrop-blur-sm">
                You
              </div>
            </div>
          )}

          {/* Audio call local stream attachment */}

          {call.callType === "audio" && (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="hidden"
            />
          )}

          {/* Hidden audio playback element */}

          <audio
            ref={(element) => {
              if (element && remoteStream) {
                element.srcObject = remoteStream;
              }
            }}
            autoPlay
          />

          {/* Connection status */}

          <div className="absolute left-4 top-4 z-20 flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-2 text-[11px] text-white/75 backdrop-blur-xl sm:left-6 sm:top-6">
            {isConnected ? (
              <Wifi size={13} className="text-emerald-400" />
            ) : (
              <LoaderCircle size={13} className="animate-spin text-rose-300" />
            )}

            <span>
              {isConnected
                ? "Connected"
                : connectionState === "failed"
                  ? "Connection failed"
                  : "Connecting"}
            </span>
          </div>

          {/* Decorative call label */}

          <div className="absolute left-4 top-16 z-20 flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-white/35 sm:left-6 sm:top-[4.5rem]">
            <Sparkles size={12} />
            Elora call
          </div>
        </div>
      </main>

      {/* Error message */}

      {roomError && (
        <div
          role="alert"
          className="relative z-20 mx-4 mb-3 flex items-start gap-2 rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-xs text-rose-100 sm:mx-auto sm:w-full sm:max-w-3xl"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <p>{roomError}</p>
        </div>
      )}

      {/* Call controls */}

      <footer className="relative z-20 flex shrink-0 flex-col items-center gap-4 border-t border-white/10 bg-black/10 px-4 py-6 backdrop-blur-xl sm:py-7">
        <div className="flex items-center justify-center gap-4 sm:gap-6">
          {/* Microphone */}

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={toggleMicrophone}
              disabled={!localStream}
              aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
              title={isMuted ? "Unmute microphone" : "Mute microphone"}
              className={[
                "flex size-14 items-center justify-center rounded-2xl border transition-all disabled:cursor-not-allowed disabled:opacity-40",
                isMuted
                  ? "border-rose-300/30 bg-rose-400/20 text-rose-200"
                  : "border-white/10 bg-white/[0.08] text-white hover:bg-white/[0.14]",
              ].join(" ")}
            >
              {isMuted ? <MicOff size={21} /> : <Mic size={21} />}
            </button>

            <span className="text-[10px] text-white/45">
              {isMuted ? "Muted" : "Microphone"}
            </span>
          </div>

          {/* Camera */}

          {call.callType === "video" && (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={toggleCamera}
                disabled={!localStream}
                aria-label={isCameraOff ? "Turn camera on" : "Turn camera off"}
                title={isCameraOff ? "Turn camera on" : "Turn camera off"}
                className={[
                  "flex size-14 items-center justify-center rounded-2xl border transition-all disabled:cursor-not-allowed disabled:opacity-40",
                  isCameraOff
                    ? "border-rose-300/30 bg-rose-400/20 text-rose-200"
                    : "border-white/10 bg-white/[0.08] text-white hover:bg-white/[0.14]",
                ].join(" ")}
              >
                {isCameraOff ? <VideoOff size={21} /> : <Video size={21} />}
              </button>

              <span className="text-[10px] text-white/45">
                {isCameraOff ? "Camera off" : "Camera"}
              </span>
            </div>
          )}

          {/* End call */}

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => void endCall()}
              disabled={isEnding}
              aria-label="End call"
              title="End call"
              className="flex size-16 items-center justify-center rounded-[22px] bg-rose-600 text-white shadow-lg shadow-rose-950/30 transition-all hover:scale-105 hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isEnding ? (
                <LoaderCircle size={23} className="animate-spin" />
              ) : (
                <PhoneOff size={23} />
              )}
            </button>

            <span className="text-[10px] text-white/45">End call</span>
          </div>
        </div>
      </footer>
    </div>
  );
}