
"use client";

/* ==========================================
   ELORA — CALLING INTERFACE
   File #63
   ========================================== */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  useRouter,
} from "next/navigation";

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
} from "lucide-react";

import type {
  CallStatus,
  CallType,
} from "@/types";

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

import type {
  RealtimeChannel,
} from "@supabase/supabase-js";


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

type CallSignalKind =
  | "ready"
  | "offer"
  | "answer"
  | "ice"
  | "ended";

interface CallSignal {
  from: string;
  kind: CallSignalKind;
  data?: unknown;
}

interface OfferData {
  type: RTCSdpType;
  sdp?: string;
}

interface IceData {
  candidate: RTCIceCandidateInit;
}


// ==========================================
// 3. HELPERS
// ==========================================

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "E";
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


function getCallStatusLabel(
  status: CallStatus,
): string {
  const labels: Record<CallStatus, string> = {
    initiated: "Starting",
    ringing: "Incoming or outgoing",
    active: "Connected",
    ended: "Ended",
    missed: "Missed",
    rejected: "Declined",
    failed: "Failed",
  };

  return labels[status];
}


function isTerminalCallStatus(
  status: CallStatus,
): boolean {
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

  const [startingCall, setStartingCall] =
    useState(false);

  const [startError, setStartError] =
    useState<string | null>(null);

  const [selectedContact, setSelectedContact] =
    useState<string | null>(null);

  const [callType, setCallType] =
    useState<CallType>("video");


  // ========================================
  // 5. REFRESH INCOMING CALLS
  // ========================================

  useEffect(() => {
    if (activeCall) {
      return;
    }

    const supabase = createClient();

    const channel = supabase
      .channel(
        `elora:user:${currentUserId}:call-invitations`,
      )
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

  async function startCall(
    contact: CallContact,
    type: CallType,
  ) {
    if (startingCall) {
      return;
    }

    setStartingCall(true);
    setStartError(null);
    setSelectedContact(contact.userId);

    const supabase = createClient();

    try {
      // Confirm both users still belong to this
      // direct conversation before creating a call.

      const {
        data: members,
        error: membersError,
      } = await supabase
        .from("conversation_members")
        .select("user_id")
        .eq(
          "conversation_id",
          contact.conversationId,
        )
        .in("user_id", [
          currentUserId,
          contact.userId,
        ]);

      if (
        membersError ||
        !members ||
        new Set(members.map((member) => member.user_id))
          .size !== 2
      ) {
        throw new Error(
          "This conversation is no longer available for calling.",
        );
      }


      // Create the call record.

      const {
        data: call,
        error: callError,
      } = await supabase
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
        throw new Error(
          "The call could not be started. Please try again.",
        );
      }


      // Register both participants.
      // The recipient joins when they open the call.

      const {
        error: participantError,
      } = await supabase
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
        console.error(
          "Call participant creation failed:",
          participantError,
        );

        await supabase
          .from("calls")
          .update({
            status: "failed",
            ended_at: new Date().toISOString(),
          })
          .eq("id", call.id)
          .eq("initiated_by", currentUserId);

        throw new Error(
          "The call invitation could not be delivered.",
        );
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
    return (
      <CallRoom
        currentUserId={currentUserId}
        call={activeCall}
      />
    );
  }


  // ========================================
  // 8. CALLS LIST UI
  // ========================================

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">

      {/* Page heading */}

      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Calls
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Stay connected with audio and video calls.
        </p>
      </div>


      {/* Errors */}

      {(loadError || startError) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0"
          />

          <p>{startError ?? loadError}</p>
        </div>
      )}


      {/* New call */}

      <section className="app-surface space-y-4 p-5">

        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PhoneOutgoing size={20} />
          </div>

          <div>
            <h2 className="font-semibold text-foreground">
              Start a call
            </h2>

            <p className="text-xs text-muted-foreground">
              Choose someone from your direct conversations.
            </p>
          </div>
        </div>


        {/* Call type */}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCallType("audio")}
            aria-pressed={callType === "audio"}
            className={[
              "flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors",
              callType === "audio"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:bg-surface-muted",
            ].join(" ")}
          >
            <Phone size={17} />
            Audio call
          </button>

          <button
            type="button"
            onClick={() => setCallType("video")}
            aria-pressed={callType === "video"}
            className={[
              "flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors",
              callType === "video"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:bg-surface-muted",
            ].join(" ")}
          >
            <Video size={17} />
            Video call
          </button>
        </div>


        {/* Contact list */}

        {contacts.length === 0 ? (
          <div className="rounded-xl bg-surface-muted p-5 text-center">
            <UserRound
              size={24}
              className="mx-auto text-muted-foreground"
            />

            <p className="mt-2 text-sm font-medium text-foreground">
              No direct conversations yet
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              Start a conversation before making your first call.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {contacts.map((contact) => (
              <div
                key={contact.userId}
                className="flex items-center gap-3 py-3"
              >
                <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                  {getInitials(contact.displayName)}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {contact.displayName}
                  </p>

                  {contact.username && (
                    <p className="truncate text-xs text-muted-foreground">
                      @{contact.username}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void startCall(contact, callType)
                  }
                  disabled={startingCall}
                  aria-label={`Start ${callType} call with ${contact.displayName}`}
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {startingCall &&
                  selectedContact === contact.userId ? (
                    <LoaderCircle
                      size={18}
                      className="animate-spin"
                    />
                  ) : callType === "video" ? (
                    <Video size={18} />
                  ) : (
                    <Phone size={18} />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

      </section>


      {/* Call history */}

      <section className="app-surface overflow-hidden">

        <div className="flex items-center justify-between border-b border-border p-5">
          <div>
            <h2 className="font-semibold text-foreground">
              Recent calls
            </h2>

            <p className="mt-1 text-xs text-muted-foreground">
              Your recent audio and video calls.
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.refresh()}
            aria-label="Refresh call history"
            title="Refresh"
            className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <RefreshCw size={17} />
          </button>
        </div>


        {history.length === 0 ? (
          <div className="p-10 text-center">
            <Clock3
              size={28}
              className="mx-auto text-muted-foreground"
            />

            <p className="mt-3 text-sm font-medium text-foreground">
              No calls yet
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              Your call history will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {history.map((call) => {
              const outgoing =
                call.initiatorId === currentUserId;

              const incoming =
                !outgoing &&
                call.status === "ringing";

              const canJoin =
                call.status === "ringing" ||
                call.status === "initiated" ||
                call.status === "active";

              return (
                <div
                  key={call.id}
                  className="flex items-center gap-3 p-4"
                >
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    {getInitials(call.peerName)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {call.peerName}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {incoming ? (
                        <PhoneIncoming
                          size={13}
                          className="text-primary"
                        />
                      ) : outgoing ? (
                        <PhoneOutgoing size={13} />
                      ) : (
                        <PhoneIncoming size={13} />
                      )}

                      <span>
                        {getCallStatusLabel(call.status)}
                      </span>

                      <span>·</span>

                      {call.callType === "video" ? (
                        <Video size={13} />
                      ) : (
                        <Phone size={13} />
                      )}

                      <span>
                        {formatCallDate(call.createdAt)}
                      </span>
                    </div>
                  </div>

                  {canJoin && (
                    <button
                      type="button"
                      onClick={() =>
                        router.push(`/calls/${call.id}`)
                      }
                      className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      {incoming ? "Join" : "Open"}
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

function CallRoom({
  currentUserId,
  call,
}: CallRoomProps) {
  const router = useRouter();

  const localVideoRef =
    useRef<HTMLVideoElement | null>(null);

  const remoteVideoRef =
    useRef<HTMLVideoElement | null>(null);

  const peerConnectionRef =
    useRef<RTCPeerConnection | null>(null);

  const channelRef =
    useRef<RealtimeChannel | null>(null);

  const localStreamRef =
    useRef<MediaStream | null>(null);

  const remoteStreamRef =
    useRef<MediaStream | null>(null);

  const pendingIceRef =
    useRef<RTCIceCandidateInit[]>([]);

  const pendingSignalsRef =
    useRef<CallSignal[]>([]);

  const channelReadyRef = useRef(false);

  const offerSentRef = useRef(false);

  const mountedRef = useRef(false);

  const [localStream, setLocalStream] =
    useState<MediaStream | null>(null);

  const [remoteStream, setRemoteStream] =
    useState<MediaStream | null>(null);

  const [isMuted, setIsMuted] =
    useState(false);

  const [isCameraOff, setIsCameraOff] =
    useState(false);

  const [isConnecting, setIsConnecting] =
    useState(true);

  const [connectionState, setConnectionState] =
    useState<RTCPeerConnectionState>("new");

  const [roomError, setRoomError] =
    useState<string | null>(null);

  const [isEnding, setIsEnding] =
    useState(false);

  const [callEnded, setCallEnded] =
    useState(isTerminalCallStatus(call.status));


  const isInitiator =
    call.initiatorId === currentUserId;


  // ========================================
  // 10. SEND SIGNALING MESSAGE
  // ========================================

  const sendSignal = useCallback(
    async (
      kind: CallSignalKind,
      data?: unknown,
    ) => {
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
        console.error(
          "Call signaling message failed:",
          result,
        );
      }
    },
    [currentUserId],
  );


  // ========================================
  // 11. APPLY QUEUED ICE CANDIDATES
  // ========================================

  const applyPendingIce = useCallback(
    async (connection: RTCPeerConnection) => {
      const candidates = [
        ...pendingIceRef.current,
      ];

      pendingIceRef.current = [];

      for (const candidate of candidates) {
        await addRemoteIceCandidate(
          connection,
          candidate,
        );
      }
    },
    [],
  );


  // ========================================
  // 12. HANDLE INCOMING SIGNALS
  // ========================================

  const handleSignal = useCallback(
    async (signal: CallSignal) => {
      if (
        signal.from === currentUserId ||
        !mountedRef.current
      ) {
        return;
      }

      const connection =
        peerConnectionRef.current;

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


      // --------------------------------------
      // Remote participant is ready
      // --------------------------------------

      if (
        signal.kind === "ready" &&
        isInitiator &&
        !offerSentRef.current
      ) {
        offerSentRef.current = true;

        const offer = await createCallOffer(
          connection,
        );

        await sendSignal("offer", offer);

        return;
      }


      // --------------------------------------
      // Receive offer
      // --------------------------------------

      if (
        signal.kind === "offer" &&
        !isInitiator
      ) {
        const offer =
          signal.data as RTCSessionDescriptionInit;

        const answer = await createCallAnswer(
          connection,
          offer,
        );

        await applyPendingIce(connection);

        await sendSignal("answer", answer);

        return;
      }


      // --------------------------------------
      // Receive answer
      // --------------------------------------

      if (
        signal.kind === "answer" &&
        isInitiator
      ) {
        const answer =
          signal.data as RTCSessionDescriptionInit;

        await applyCallAnswer(
          connection,
          answer,
        );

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


      // --------------------------------------
      // Receive ICE candidate
      // --------------------------------------

      if (signal.kind === "ice") {
        const iceData =
          signal.data as IceData;

        if (!iceData?.candidate) {
          return;
        }

        if (!connection.remoteDescription) {
          pendingIceRef.current.push(
            iceData.candidate,
          );
        } else {
          await addRemoteIceCandidate(
            connection,
            iceData.candidate,
          );
        }
      }
    },
    [
      applyPendingIce,
      call.id,
      currentUserId,
      isInitiator,
      sendSignal,
    ],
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
        setRoomError(
          "Your browser does not support WebRTC calling.",
        );
        setIsConnecting(false);
        return;
      }

      try {
        // ------------------------------------
        // Request local camera/microphone
        // ------------------------------------

        const stream = await getLocalMedia(
          call.callType,
        );

        if (disposed) {
          stopMediaStream(stream);
          return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }


        // ------------------------------------
        // Create peer connection
        // ------------------------------------

        const connection = createPeerConnection({
          onIceCandidate(candidate) {
            void sendSignal("ice", {
              candidate,
            });
          },

          onTrack(event) {
            const incomingStream =
              event.streams[0];

            if (!incomingStream) {
              return;
            }

            remoteStreamRef.current =
              incomingStream;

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

        addLocalTracks(
          connection,
          stream,
        );


        // ------------------------------------
        // Mark the recipient as joined
        // ------------------------------------

        if (!isInitiator) {
          const supabase = createClient();

          const {
            error: joinError,
          } = await supabase
            .from("call_participants")
            .update({
              joined_at: new Date().toISOString(),
            })
            .eq("call_id", call.id)
            .eq("user_id", currentUserId);

          if (joinError) {
            throw new Error(
              "You could not join this call.",
            );
          }
        }


        // ------------------------------------
        // Connect private Realtime channel
        // ------------------------------------

        const supabase = createClient();

        const channel = supabase.channel(
          `elora-call:${call.id}`,
          {
            config: {
              private: true,
              broadcast: {
                self: false,
              },
            },
          },
        );

        channelRef.current = channel;

        channel.on(
          "broadcast",
          {
            event: "signal",
          },
          ({ payload }) => {
            const signal =
              payload as CallSignal;

            void handleSignal(signal).catch(
              (error: unknown) => {
                console.error(
                  "Call signal handling failed:",
                  error,
                );

                setRoomError(
                  "A call connection error occurred.",
                );
              },
            );
          },
        );

        channel.subscribe(async (status) => {
          if (disposed) {
            return;
          }

          if (status === "SUBSCRIBED") {
            channelReadyRef.current = true;

            const queued = [
              ...pendingSignalsRef.current,
            ];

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

          if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT"
          ) {
            setRoomError(
              "Secure call signaling could not connect. Check your Realtime configuration.",
            );
          }
        });
      } catch (error) {
        console.error(
          "Call initialization failed:",
          error,
        );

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

      closePeerConnection(
        peerConnectionRef.current,
      );

      peerConnectionRef.current = null;

      stopMediaStream(
        localStreamRef.current,
      );

      localStreamRef.current = null;

      stopMediaStream(
        remoteStreamRef.current,
      );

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
    if (
      localVideoRef.current &&
      localStream
    ) {
      localVideoRef.current.srcObject =
        localStream;
    }
  }, [localStream]);


  // ========================================
  // 15. ATTACH REMOTE VIDEO
  // ========================================

  useEffect(() => {
    if (
      remoteVideoRef.current &&
      remoteStream
    ) {
      remoteVideoRef.current.srcObject =
        remoteStream;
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

    const {
      error: participantError,
    } = await supabase
      .from("call_participants")
      .update({
        left_at: now,
      })
      .eq("call_id", call.id)
      .eq("user_id", currentUserId);

    if (participantError) {
      console.error(
        "Call participant exit update failed:",
        participantError,
      );
    }

    if (isInitiator) {
      const {
        error: callUpdateError,
      } = await supabase
        .from("calls")
        .update({
          status: "ended",
          ended_at: now,
        })
        .eq("id", call.id)
        .eq("initiated_by", currentUserId);

      if (callUpdateError) {
        console.error(
          "Call end update failed:",
          callUpdateError,
        );
      }
    }

    setCallEnded(true);
    setIsConnecting(false);

    closePeerConnection(
      peerConnectionRef.current,
    );

    stopMediaStream(
      localStreamRef.current,
    );

    stopMediaStream(
      remoteStreamRef.current,
    );

    router.push("/calls");
    router.refresh();
  }


  // ========================================
  // 19. TERMINATED CALL SCREEN
  // ========================================

  if (callEnded) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-5">
        <div className="app-surface w-full max-w-md p-8 text-center">

          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
            <PhoneOff size={28} />
          </div>

          <h1 className="mt-5 text-xl font-semibold text-foreground">
            Call ended
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Your call with {call.peerName} has ended.
          </p>

          <button
            type="button"
            onClick={() => router.push("/calls")}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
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

  return (
    <div className="relative flex min-h-[calc(100dvh-68px)] flex-col overflow-hidden bg-background">

      {/* Call header */}

      <header className="flex shrink-0 items-center justify-between border-b border-border bg-surface px-4 py-3 sm:px-6">

        <button
          type="button"
          onClick={() => router.push("/calls")}
          aria-label="Back to calls"
          className="flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <ArrowLeft size={19} />
        </button>

        <div className="min-w-0 text-center">
          <h1 className="truncate text-sm font-semibold text-foreground">
            {call.peerName}
          </h1>

          <p className="text-xs text-muted-foreground">
            {call.callType === "video"
              ? "Video call"
              : "Audio call"}
          </p>
        </div>

        <div className="flex size-10 items-center justify-center text-muted-foreground">
          {call.callType === "video" ? (
            <Video size={19} />
          ) : (
            <Phone size={19} />
          )}
        </div>

      </header>


      {/* Media stage */}

      <main className="relative flex min-h-0 flex-1 items-center justify-center bg-neutral-950 p-3 sm:p-6">

        {/* Remote participant */}

        {call.callType === "video" && remoteStream ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center">

            <div className="flex size-28 items-center justify-center rounded-full bg-white/10 text-3xl font-semibold text-white ring-1 ring-white/15">
              {getInitials(call.peerName)}
            </div>

            <h2 className="mt-5 text-xl font-semibold text-white">
              {call.peerName}
            </h2>

            <p className="mt-2 text-sm text-white/60">
              {isConnecting
                ? "Waiting for the other participant..."
                : connectionState === "connected"
                  ? "Connected"
                  : "Connecting..."}
            </p>

          </div>
        )}


        {/* Remote video placeholder overlay */}

        {call.callType === "video" &&
          !remoteStream && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="flex size-24 items-center justify-center rounded-full bg-white/10 text-2xl font-semibold text-white">
                {getInitials(call.peerName)}
              </div>

              <p className="mt-4 text-sm text-white/70">
                Waiting for {call.peerName}...
              </p>
            </div>
          )}


        {/* Local camera preview */}

        {call.callType === "video" && (
          <div className="absolute bottom-4 right-4 z-10 aspect-video w-28 overflow-hidden rounded-xl border border-white/20 bg-neutral-900 shadow-xl sm:bottom-6 sm:right-6 sm:w-48">

            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="size-full object-cover"
            />

            {isCameraOff && (
              <div className="absolute inset-0 flex items-center justify-center bg-neutral-900 text-white">
                <VideoOff size={22} />
              </div>
            )}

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

        {/* Connection state */}

        <div className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-full bg-black/40 px-3 py-2 text-xs text-white/80 backdrop-blur-sm">
          {isConnecting && (
            <LoaderCircle
              size={14}
              className="animate-spin"
            />
          )}

          {connectionState === "connected"
            ? "Connected"
            : connectionState === "failed"
              ? "Connection failed"
              : "Connecting"}
        </div>

      </main>


      {/* Error message */}

      {roomError && (
        <div
          role="alert"
          className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive"
        >
          <AlertCircle
            size={16}
            className="mt-0.5 shrink-0"
          />

          <p>{roomError}</p>
        </div>
      )}


      {/* Call controls */}

      <footer className="flex shrink-0 items-center justify-center gap-3 border-t border-border bg-surface px-4 py-6 sm:gap-5">

        <button
          type="button"
          onClick={toggleMicrophone}
          disabled={!localStream}
          aria-label={
            isMuted
              ? "Unmute microphone"
              : "Mute microphone"
          }
          title={
            isMuted
              ? "Unmute microphone"
              : "Mute microphone"
          }
          className={[
            "flex size-12 items-center justify-center rounded-full transition-colors disabled:opacity-40",
            isMuted
              ? "bg-destructive text-white"
              : "bg-secondary text-secondary-foreground hover:bg-nav-active",
          ].join(" ")}
        >
          {isMuted ? (
            <MicOff size={20} />
          ) : (
            <Mic size={20} />
          )}
        </button>


        {call.callType === "video" && (
          <button
            type="button"
            onClick={toggleCamera}
            disabled={!localStream}
            aria-label={
              isCameraOff
                ? "Turn camera on"
                : "Turn camera off"
            }
            title={
              isCameraOff
                ? "Turn camera on"
                : "Turn camera off"
            }
            className={[
              "flex size-12 items-center justify-center rounded-full transition-colors disabled:opacity-40",
              isCameraOff
                ? "bg-destructive text-white"
                : "bg-secondary text-secondary-foreground hover:bg-nav-active",
            ].join(" ")}
          >
            {isCameraOff ? (
              <VideoOff size={20} />
            ) : (
              <Video size={20} />
            )}
          </button>
        )}


        <button
          type="button"
          onClick={() => void endCall()}
          disabled={isEnding}
          aria-label="End call"
          title="End call"
          className="flex size-14 items-center justify-center rounded-full bg-destructive text-white shadow-lg transition-transform hover:scale-105 disabled:opacity-50"
        >
          {isEnding ? (
            <LoaderCircle
              size={22}
              className="animate-spin"
            />
          ) : (
            <PhoneOff size={22} />
          )}
        </button>

      </footer>

    </div>
  );
}
