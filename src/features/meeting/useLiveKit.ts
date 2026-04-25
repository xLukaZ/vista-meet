'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Room,
  RoomEvent,
  RemoteParticipant,
  Track,
  ParticipantEvent,
  setLogLevel,
  LogLevel,
} from 'livekit-client';
// Track.Source is a namespace on the Track import — no extra import needed.

// "Unknown DataChannel error on lossy/reliable {}" is a benign LiveKit internal
// warning emitted when an empty data-channel frame is received. setLogLevel
// alone doesn't suppress it (logged at warn level). Patch console to drop
// only these specific strings while leaving all other warnings/errors intact.
setLogLevel(LogLevel.warn);
if (typeof window !== 'undefined') {
  (['warn', 'error'] as const).forEach((method) => {
    const orig = console[method].bind(console);
    (console[method] as any) = (...args: any[]) => {
      if (typeof args[0] === 'string' && args[0].startsWith('Unknown DataChannel error')) return;
      orig(...args);
    };
  });
}

export function useLiveKit(roomId: string, userId: string, userName: string) {
  const roomRef = useRef<Room | null>(null);

  const [room,         setRoom]         = useState<Room | null>(null);
  const [connected,    setConnected]     = useState(false);
  const [connecting,   setConnecting]   = useState(false);
  const [isMuted,      setIsMuted]      = useState(false);
  const [isCamOff,     setIsCamOff]     = useState(false);
  const [isSharing,    setIsSharing]    = useState(false);
  const [participants, setParticipants] = useState<RemoteParticipant[]>([]);
  const [error,        setError]        = useState<string | null>(null);

  useEffect(() => {
    if (!roomId || !userId) return;

    let lkRoom: Room;

    (async () => {
      setConnecting(true);
      try {
        const res = await fetch(
          `/api/livekit-token?roomId=${encodeURIComponent(roomId)}&userId=${encodeURIComponent(userId)}&userName=${encodeURIComponent(userName)}`
        );
        if (!res.ok) throw new Error('Token-Generierung fehlgeschlagen');
        const { token, serverUrl } = await res.json();

        lkRoom = new Room({
          adaptiveStream: true,
          dynacast: true,
          audioCaptureDefaults: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        roomRef.current = lkRoom;

        lkRoom.on(RoomEvent.ParticipantConnected,    (p) => setParticipants(prev => [...prev, p]));
        lkRoom.on(RoomEvent.ParticipantDisconnected, (p) => setParticipants(prev => prev.filter(x => x.identity !== p.identity)));
        lkRoom.on(RoomEvent.Disconnected, () => {
          setConnected(false);
          setRoom(null);
          setParticipants([]);
        });
        lkRoom.on(RoomEvent.LocalTrackPublished, () => {
          setIsSharing(
            Array.from(lkRoom.localParticipant.trackPublications.values())
              .some(t => t.source === Track.Source.ScreenShare && t.isEnabled)
          );
        });
        lkRoom.on(RoomEvent.LocalTrackUnpublished, () => setIsSharing(false));

        await lkRoom.connect(serverUrl, token);

        // Retry enable camera+mic up to 3×  — first attempt can fail with
        // "engine not connected" if the WebRTC publisher peer-connection hasn't
        // finished its ICE handshake yet immediately after signaling connect.
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            if (attempt > 0) await new Promise(r => setTimeout(r, 600 * attempt));
            await lkRoom.localParticipant.enableCameraAndMicrophone();
            break;
          } catch (e) {
            console.warn(`[LiveKit] enableCameraAndMicrophone attempt ${attempt + 1} failed:`, e);
            if (attempt === 2) console.error('[LiveKit] Camera/mic could not be enabled after 3 attempts');
          }
        }

        // TrackMuted/TrackUnmuted fire with the TrackPublication as argument —
        // read mute state from the publication directly instead of from
        // isMicrophoneEnabled, which LiveKit updates *after* the event fires.
        // Reading the stale property causes a brief "wrong state" flash that
        // makes muting appear delayed.
        lkRoom.localParticipant.on(ParticipantEvent.TrackMuted, (pub: any) => {
          if (pub?.kind === Track.Kind.Audio) setIsMuted(true);
          if (pub?.kind === Track.Kind.Video && pub?.source === Track.Source.Camera) setIsCamOff(true);
        });
        lkRoom.localParticipant.on(ParticipantEvent.TrackUnmuted, (pub: any) => {
          if (pub?.kind === Track.Kind.Audio) setIsMuted(false);
          if (pub?.kind === Track.Kind.Video && pub?.source === Track.Source.Camera) setIsCamOff(false);
        });
        // Published/Unpublished: track added or fully removed — re-read ground truth.
        const syncTrackState = () => {
          setIsMuted(!lkRoom.localParticipant.isMicrophoneEnabled);
          setIsCamOff(!lkRoom.localParticipant.isCameraEnabled);
        };
        lkRoom.localParticipant.on(ParticipantEvent.LocalTrackPublished,   syncTrackState);
        lkRoom.localParticipant.on(ParticipantEvent.LocalTrackUnpublished, syncTrackState);

        // Seed initial state from actual track state after enable
        syncTrackState();

        setRoom(lkRoom);
        setParticipants(Array.from(lkRoom.remoteParticipants.values()));
        setConnected(true);
      } catch (err) {
        setError(`LiveKit Fehler: ${err}`);
        console.error('LiveKit connection failed:', err);
      } finally {
        setConnecting(false);
      }
    })();

    return () => {
      lkRoom?.disconnect();
      roomRef.current = null;
      setRoom(null);
    };
  }, [roomId, userId, userName]);

  // Optimistic updates: flip state immediately so the UI feels instant,
  // then let the track-event listener reconcile once LiveKit confirms.
  const toggleMute = useCallback(async () => {
    const lp = roomRef.current?.localParticipant;
    if (!lp) return;
    setIsMuted(lp.isMicrophoneEnabled); // optimistic: enabled→muted, disabled→unmuted
    try {
      await lp.setMicrophoneEnabled(!lp.isMicrophoneEnabled);
    } catch (err) {
      console.warn('toggleMute failed:', err);
      setIsMuted(!lp.isMicrophoneEnabled); // reconcile on error
    }
  }, []);

  const toggleCamera = useCallback(async () => {
    const lp = roomRef.current?.localParticipant;
    if (!lp) return;
    setIsCamOff(lp.isCameraEnabled); // optimistic: enabled→off, disabled→on
    try {
      await lp.setCameraEnabled(!lp.isCameraEnabled);
    } catch (err) {
      console.warn('toggleCamera failed:', err);
      setIsCamOff(!lp.isCameraEnabled); // reconcile on error
    }
  }, []);

  const toggleScreenShare = useCallback(async () => {
    const lp = roomRef.current?.localParticipant;
    if (!lp) return;
    try {
      await lp.setScreenShareEnabled(!isSharing);
      setIsSharing(prev => !prev);
    } catch (err) {
      console.warn('toggleScreenShare failed:', err);
    }
  }, [isSharing]);

  const leaveRoom = useCallback(() => {
    roomRef.current?.disconnect();
  }, []);

  return {
    room,
    connected,
    connecting,
    isMuted,
    isCamOff,
    isSharing,
    participants,
    error,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
    leaveRoom,
  };
}
