
/* ==========================================
   ELORA — WEBRTC UTILITIES
   File #60
   ========================================== */


// ==========================================
// 1. TYPES
// ==========================================

export interface WebRtcOptions {
  onIceCandidate?: (
    candidate: RTCIceCandidateInit,
  ) => void;

  onTrack?: (
    event: RTCTrackEvent,
  ) => void;

  onConnectionStateChange?: (
    state: RTCPeerConnectionState,
  ) => void;

  onIceConnectionStateChange?: (
    state: RTCIceConnectionState,
  ) => void;
}


// ==========================================
// 2. ICE CONFIGURATION
// ==========================================

const ICE_SERVERS: RTCIceServer[] = [
  {
    urls: ["stun:stun.l.google.com:19302"],
  },
];

export function getRtcConfiguration(): RTCConfiguration {
  return {
    iceServers: ICE_SERVERS,
    iceCandidatePoolSize: 10,
    bundlePolicy: "max-bundle",
  };
}


// ==========================================
// 3. BROWSER SUPPORT
// ==========================================

export function isWebRtcSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof window.RTCPeerConnection !== "undefined"
  );
}


// ==========================================
// 4. GET LOCAL MEDIA
// ==========================================

export async function getLocalMedia(
  callType: "audio" | "video",
): Promise<MediaStream> {
  if (!isWebRtcSupported()) {
    throw new Error(
      "Your browser does not support audio and video calling.",
    );
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video:
        callType === "video"
          ? {
              width: {
                ideal: 1280,
                max: 1920,
              },
              height: {
                ideal: 720,
                max: 1080,
              },
              frameRate: {
                ideal: 30,
                max: 30,
              },
            }
          : false,
    });
  } catch (error) {
    if (
      error instanceof DOMException &&
      error.name === "NotAllowedError"
    ) {
      throw new Error(
        "Camera or microphone permission was denied. Allow access in your browser settings and try again.",
      );
    }

    if (
      error instanceof DOMException &&
      error.name === "NotFoundError"
    ) {
      throw new Error(
        "No compatible camera or microphone was found.",
      );
    }

    if (
      error instanceof DOMException &&
      error.name === "NotReadableError"
    ) {
      throw new Error(
        "Your camera or microphone is already being used by another application.",
      );
    }

    throw new Error(
      "Your camera or microphone could not be started.",
    );
  }
}


// ==========================================
// 5. CREATE PEER CONNECTION
// ==========================================

export function createPeerConnection(
  options: WebRtcOptions = {},
): RTCPeerConnection {
  if (typeof window === "undefined") {
    throw new Error(
      "A WebRTC connection can only be created in the browser.",
    );
  }

  const connection = new RTCPeerConnection(
    getRtcConfiguration(),
  );

  connection.onicecandidate = (event) => {
    if (event.candidate) {
      options.onIceCandidate?.(
        event.candidate.toJSON(),
      );
    }
  };

  connection.ontrack = (event) => {
    options.onTrack?.(event);
  };

  connection.onconnectionstatechange = () => {
    options.onConnectionStateChange?.(
      connection.connectionState,
    );
  };

  connection.oniceconnectionstatechange = () => {
    options.onIceConnectionStateChange?.(
      connection.iceConnectionState,
    );
  };

  return connection;
}


// ==========================================
// 6. ADD LOCAL MEDIA TRACKS
// ==========================================

export function addLocalTracks(
  connection: RTCPeerConnection,
  stream: MediaStream,
): void {
  for (const track of stream.getTracks()) {
    const alreadyAdded = connection
      .getSenders()
      .some(
        (sender) => sender.track?.id === track.id,
      );

    if (!alreadyAdded) {
      connection.addTrack(track, stream);
    }
  }
}


// ==========================================
// 7. CREATE OFFER
// ==========================================

export async function createCallOffer(
  connection: RTCPeerConnection,
): Promise<RTCSessionDescriptionInit> {
  const offer = await connection.createOffer({
    offerToReceiveAudio: true,
    offerToReceiveVideo: true,
  });

  await connection.setLocalDescription(offer);

  return offer;
}


// ==========================================
// 8. ACCEPT OFFER AND CREATE ANSWER
// ==========================================

export async function createCallAnswer(
  connection: RTCPeerConnection,
  offer: RTCSessionDescriptionInit,
): Promise<RTCSessionDescriptionInit> {
  await connection.setRemoteDescription(
    new RTCSessionDescription(offer),
  );

  const answer = await connection.createAnswer();

  await connection.setLocalDescription(answer);

  return answer;
}


// ==========================================
// 9. APPLY REMOTE ANSWER
// ==========================================

export async function applyCallAnswer(
  connection: RTCPeerConnection,
  answer: RTCSessionDescriptionInit,
): Promise<void> {
  await connection.setRemoteDescription(
    new RTCSessionDescription(answer),
  );
}


// ==========================================
// 10. ADD REMOTE ICE CANDIDATE
// ==========================================

export async function addRemoteIceCandidate(
  connection: RTCPeerConnection,
  candidate: RTCIceCandidateInit,
): Promise<void> {
  await connection.addIceCandidate(
    new RTCIceCandidate(candidate),
  );
}


// ==========================================
// 11. STOP MEDIA STREAM
// ==========================================

export function stopMediaStream(
  stream: MediaStream | null | undefined,
): void {
  if (!stream) {
    return;
  }

  for (const track of stream.getTracks()) {
    track.stop();
  }
}


// ==========================================
// 12. CLOSE PEER CONNECTION
// ==========================================

export function closePeerConnection(
  connection: RTCPeerConnection | null | undefined,
): void {
  if (!connection) {
    return;
  }

  connection.onicecandidate = null;
  connection.ontrack = null;
  connection.onconnectionstatechange = null;
  connection.oniceconnectionstatechange = null;

  for (const sender of connection.getSenders()) {
    sender.track?.stop();
  }

  connection.close();
}
