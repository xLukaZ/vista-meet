'use client';
import { useEffect, useReducer, useCallback, useState, useRef } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { MatterportViewer } from '@/features/tour/MatterportViewer';
import { VideoPanel } from '@/features/meeting/VideoPanel';
import { MeetingBar } from '@/ui/MeetingBar';
import { ChatPanel } from '@/features/realtime/ChatPanel';
import { PinPanel } from '@/features/pins/PinPanel';
import { SettingsPanel } from '@/features/admin/SettingsPanel';
import { useMatterportSDK } from '@/features/tour/useMatterportSDK';
import { useLiveKit } from '@/features/meeting/useLiveKit';
import { usePresenceSync } from '@/features/realtime/usePresenceSync';
import { useAdminControls } from '@/features/admin/useAdminControls';
import { useAvatarEngine } from '@/features/avatar/useAvatarEngine';
import { useSpatialAudio } from '@/features/audio/useSpatialAudio';
import { useMeetingTimer } from '@/features/meeting/useMeetingTimer';
import { usePins } from '@/features/pins/usePins';
import type { Participant, AdminEvent, ChatMessage, Reaction, RoomPin, RoomSettings } from '@/types';

// ─── State ──────────────────────────────────────────────────────
type State = {
  participants: Map<string, Participant>;
  chatMessages: ChatMessage[];
  isFollowActive: boolean;
  showChat: boolean;
  showPins: boolean;
};

type Action =
  | { type: 'UPDATE_PARTICIPANT'; participant: Participant }
  | { type: 'REMOVE_PARTICIPANT'; userId: string }
  | { type: 'ADD_CHAT'; message: ChatMessage }
  | { type: 'SET_FOLLOW'; active: boolean }
  | { type: 'TOGGLE_CHAT' }
  | { type: 'TOGGLE_PINS' };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'UPDATE_PARTICIPANT': {
      const next = new Map(state.participants);
      next.set(action.participant.userId, action.participant);
      return { ...state, participants: next };
    }
    case 'REMOVE_PARTICIPANT': {
      const next = new Map(state.participants);
      next.delete(action.userId);
      return { ...state, participants: next };
    }
    case 'ADD_CHAT':
      return { ...state, chatMessages: [...state.chatMessages, action.message] };
    case 'SET_FOLLOW':
      return { ...state, isFollowActive: action.active };
    case 'TOGGLE_CHAT':
      return { ...state, showChat: !state.showChat };
    case 'TOGGLE_PINS':
      return { ...state, showPins: !state.showPins };
    default:
      return state;
  }
}

// ─── Room Page ───────────────────────────────────────────────────
export default function RoomPage() {
  const params       = useParams();
  const searchParams = useSearchParams();
  const router       = useRouter();

  const roomId  = params.roomId as string;
  const modelId = searchParams.get('model') ?? 'j4RZx7ZGM6T';

  // Session data lives in sessionStorage — admin/userId/avatarUrl never appear in the
  // URL so participants cannot escalate privileges by editing the address bar.
  // Read in useEffect (not lazy initializer) so SSR and initial client render both
  // start with null, avoiding a hydration mismatch when isAdmin affects JSX structure.
  const [sessionData, setSessionData] = useState<{
    userId: string; name: string; isAdmin: boolean; avatarUrl: string | null;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(`meet:session:${roomId}`);
      if (raw) setSessionData(JSON.parse(raw));
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stable userId: use session value when available, empty string before load so
  // hooks that guard on userId being non-empty don't fire until session is ready.
  const userId    = sessionData?.userId  ?? '';
  const userName  = sessionData?.name    ?? 'Gast';
  const isAdmin   = sessionData?.isAdmin === true;
  const avatarUrl = sessionData?.avatarUrl ?? undefined;

  const timer = useMeetingTimer();

  const [settings, setSettings] = useState<RoomSettings>({
    avatarsEnabled: true,
    gazeRaysEnabled: true,
    spatialAudioEnabled: false,
    reactionsEnabled: true,
  });
  const [showSettings, setShowSettings] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [reactions,    setReactions]    = useState<Reaction[]>([]);
  const [pinPlacing,   setPinPlacing]   = useState(false);
  const pinPlacementHandlerRef = useRef<(() => void) | null>(null);

  const [state, dispatch] = useReducer(reducer, {
    participants: new Map(),
    chatMessages: [],
    isFollowActive: false,
    showChat: false,
    showPins: false,
  });

  // Keep latest settings + follow state in refs so async callbacks always
  // read the current value without stale-closure issues.
  const settingsRef      = useRef(settings);
  const isFollowActiveRef = useRef(false);
  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { isFollowActiveRef.current = state.isFollowActive; }, [state.isFollowActive]);

  // publishPose und handleLeave als Refs — kein stale-closure, kein Re-render
  const publishPoseRef    = useRef<((p: import('@/types').CameraPose) => void) | null>(null);
  const handleLeaveRef    = useRef<(() => void) | null>(null);
  const pinCbRef          = useRef({ onPinAdded: (_p: RoomPin) => {}, onPinRemoved: (_id: string) => {} });
  const clearAllAvatarsRef = useRef<() => void>(() => {});
  const addAvatarRef       = useRef<(p: import('@/types').Participant & { pose: import('@/types').CameraPose }) => void>(() => {});

  // Poses in Ref — kein React-State-Update bei Kamerabewegungen
  const remotePosesRef      = useRef<Map<string, import('@/types').CameraPose>>(new Map());
  const metaFingerprintRef  = useRef<Map<string, string>>(new Map());

  const { iframeRef, sdk, sdkReady, iframeLoaded, getCurrentPose, error: sdkError, teleportTo } =
    useMatterportSDK(modelId, (pose) => publishPoseRef.current?.(pose));

  const liveKit = useLiveKit(roomId, userId, userName);

  const { addAvatar, updateAvatar, removeAvatar, clearAllAvatars, setGazeRaysVisible } =
    useAvatarEngine(sdk, sdkReady, iframeRef);

  // Keep refs up-to-date so handleAdminEvent can call them without stale closures.
  useEffect(() => { clearAllAvatarsRef.current = clearAllAvatars; }, [clearAllAvatars]);
  useEffect(() => { addAvatarRef.current = addAvatar as any; }, [addAvatar]);

  // Spatial audio — uses LiveKit remote participants + pose refs
  useSpatialAudio(
    settings.spatialAudioEnabled,
    liveKit.participants,
    getCurrentPose,
    (uid) => remotePosesRef.current.get(uid),
  );

  // React to settings changes for avatar/gaze toggles
  useEffect(() => {
    setGazeRaysVisible(settings.gazeRaysEnabled);
  }, [settings.gazeRaysEnabled, setGazeRaysVisible]);

  useEffect(() => {
    if (!settings.avatarsEnabled) {
      clearAllAvatars();
    } else if (sdkReady) {
      // Re-spawn avatars when re-enabled
      for (const [uid, pose] of remotePosesRef.current) {
        const participant = state.participants.get(uid);
        if (participant) addAvatar({ ...participant, pose });
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.avatarsEnabled]);

  const handleAdminEvent = useCallback((event: AdminEvent) => {
    if (event.type === 'follow:start') {
      dispatch({ type: 'SET_FOLLOW', active: true });
      // Remove all avatars from the scene and GPU memory while following —
      // the follow camera moves constantly, avatars are a distraction and waste.
      clearAllAvatarsRef.current();
    }
    if (event.type === 'follow:stop') {
      dispatch({ type: 'SET_FOLLOW', active: false });
      // Avatars are respawned in the useEffect below that watches isFollowActive.
    }
    if (event.type === 'gather' && (!event.payload.targetUserId || event.payload.targetUserId === userId)) {
      teleportTo(event.payload.pose);
    }
    if (event.type === 'follow:pose') {
      teleportTo(event.payload.pose);
    }
    if (event.type === 'bring' && event.payload.targetUserId === userId) {
      teleportTo(event.payload.pose);
    }
    if (event.type === 'kick' && event.payload.targetUserId === userId) {
      handleLeaveRef.current?.();
    }
  }, [teleportTo, userId]);

  const {
    publishPose, publishMuteState, publishAdminEvent, sendChatMessage, sendReaction,
    publishPin, unpublishPin,
  } = usePresenceSync({
    roomId, userId, userName, avatarUrl, isAdmin,
    isMuted: liveKit.isMuted,
    isCamOff: liveKit.isCamOff,
    onParticipantUpdate: async (participant) => {
      if (participant.pose) {
        remotePosesRef.current.set(participant.userId, participant.pose);
        // Skip avatar updates while follow mode is active — clearAllAvatars()
        // was already called on follow:start and we don't want pose updates
        // to immediately re-add the models.
        if (settingsRef.current.avatarsEnabled && !isFollowActiveRef.current) {
          await addAvatar(participant);
          updateAvatar(participant.userId, participant.pose);
        }
      }

      const fingerprint = `${participant.userName}|${participant.isMuted}|${participant.isCamOff}|${participant.isAdmin}|${participant.isOnline}`;
      if (metaFingerprintRef.current.get(participant.userId) !== fingerprint) {
        metaFingerprintRef.current.set(participant.userId, fingerprint);
        dispatch({ type: 'UPDATE_PARTICIPANT', participant: { ...participant, pose: null } });
      }
    },
    onParticipantLeave: (uid) => {
      dispatch({ type: 'REMOVE_PARTICIPANT', userId: uid });
      removeAvatar(uid);
      remotePosesRef.current.delete(uid);
      metaFingerprintRef.current.delete(uid);
    },
    onAdminEvent: handleAdminEvent,
    onChatMessage: (msg) => dispatch({ type: 'ADD_CHAT', message: msg }),
    onPinAdd:    (pin: RoomPin)  => pinCbRef.current.onPinAdded(pin),
    onPinRemove: (pinId: string) => pinCbRef.current.onPinRemoved(pinId),
    onReaction: (reaction) => {
      if (!settings.reactionsEnabled) return;
      setReactions(prev => {
        if (prev.some(r => r.id === reaction.id)) return prev; // deduplicate
        return [...prev, reaction];
      });
      setTimeout(() => setReactions(prev => prev.filter(r => r.id !== reaction.id)), 3500);
    },
  });

  publishPoseRef.current = publishPose;

  const pinHook = usePins(sdk, sdkReady, userId, userName, publishPin, unpublishPin);
  pinCbRef.current = { onPinAdded: pinHook.onPinAdded, onPinRemoved: pinHook.onPinRemoved };

  // Broadcast mute/cam status immediately when it changes
  useEffect(() => {
    publishMuteState();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKit.isMuted, liveKit.isCamOff]);

  const adminControls = useAdminControls({
    isAdmin,
    getCurrentPose,
    teleportTo,
    publishAdminEvent,
    onAdminEvent: handleAdminEvent,
  });

  // SDK later than first participants — backfill avatars
  useEffect(() => {
    if (!sdkReady || !settings.avatarsEnabled) return;
    for (const [uid, pose] of remotePosesRef.current) {
      const participant = state.participants.get(uid);
      if (participant) addAvatar({ ...participant, pose });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sdkReady]);

  // When follow mode ends, re-spawn avatars if the setting is still enabled.
  useEffect(() => {
    if (state.isFollowActive) return; // follow started — avatars already cleared
    if (!settingsRef.current.avatarsEnabled || !sdkReady) return;
    for (const [uid, pose] of remotePosesRef.current) {
      const participant = state.participants.get(uid);
      if (participant) addAvatar({ ...participant, pose });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isFollowActive]);

  const handleLeave = useCallback(() => {
    liveKit.leaveRoom();
    router.push('/');
  }, [liveKit, router]);

  handleLeaveRef.current = handleLeave;

  const copyInviteLink = useCallback(() => {
    const link = `${window.location.origin}/join/${roomId}?model=${modelId}`;
    navigator.clipboard.writeText(link).then(() => {
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2500);
    });
  }, [roomId, modelId]);

  const handleKick = useCallback((targetUserId: string) => {
    const pose = getCurrentPose();
    publishAdminEvent('kick', { targetUserId, pose });
  }, [getCurrentPose, publishAdminEvent]);

  const handleBringHere = useCallback((targetUserId: string) => {
    const pose = getCurrentPose();
    if (pose) publishAdminEvent('bring', { targetUserId, pose });
  }, [getCurrentPose, publishAdminEvent]);

  const handleGoTo = useCallback((targetUserId: string) => {
    const pose = remotePosesRef.current.get(targetUserId);
    if (pose) teleportTo(pose);
  }, [teleportTo]);

  const handleChangeSettings = useCallback((patch: Partial<RoomSettings>) => {
    setSettings(prev => ({ ...prev, ...patch }));
  }, []);

  const startPinPlacement = useCallback((text: string) => {
    setPinPlacing(true);
    const doc = iframeRef.current?.contentDocument;
    const handler = () => {
      const pose = getCurrentPose();
      pinHook.placePin(text, pose?.position ?? { x: 0, y: 0, z: 0 });
      setPinPlacing(false);
      pinPlacementHandlerRef.current = null;
    };
    pinPlacementHandlerRef.current = handler;
    if (doc) {
      doc.addEventListener('click', handler, { once: true });
    } else {
      // No same-origin doc available — place at camera position immediately.
      handler();
    }
  }, [iframeRef, getCurrentPose, pinHook]);

  const cancelPinPlacement = useCallback(() => {
    if (pinPlacementHandlerRef.current) {
      iframeRef.current?.contentDocument?.removeEventListener('click', pinPlacementHandlerRef.current);
      pinPlacementHandlerRef.current = null;
    }
    setPinPlacing(false);
  }, [iframeRef]);

  return (
    <div style={{
      position: 'relative',
      width: '100vw',
      height: '100vh',
      overflow: 'hidden',
      background: '#000',
    }}>
      {/* 1. Matterport Tour */}
      <MatterportViewer modelId={modelId} iframeRef={iframeRef} />

      {/* 2. Video Panel (collapsible right strip) */}
      {liveKit.room && liveKit.connected && (
        <VideoPanel
          room={liveKit.room}
          participants={liveKit.participants}
          isAdmin={isAdmin}
          reactions={reactions}
          onBringHere={handleBringHere}
          onGoTo={handleGoTo}
        />
      )}

      {/* 3. Meeting Bar */}
      <MeetingBar
        isMuted={liveKit.isMuted}
        isCamOff={liveKit.isCamOff}
        isSharing={liveKit.isSharing}
        isAdmin={isAdmin}
        isFollowActive={state.isFollowActive}
        timer={timer}
        showChat={state.showChat}
        showPins={state.showPins}
        onToggleMute={liveKit.toggleMute}
        onToggleCam={liveKit.toggleCamera}
        onToggleShare={liveKit.toggleScreenShare}
        onGatherAll={adminControls.gatherAll}
        onStartFollow={adminControls.startFollowMode}
        onStopFollow={adminControls.stopFollowMode}
        onToggleChat={() => dispatch({ type: 'TOGGLE_CHAT' })}
        onTogglePins={() => dispatch({ type: 'TOGGLE_PINS' })}
        onOpenSettings={() => setShowSettings(true)}
        onSendReaction={(emoji) => settings.reactionsEnabled && sendReaction(emoji)}
        onLeave={handleLeave}
      />

      {/* 4. Chat */}
      {state.showChat && (
        <ChatPanel
          messages={state.chatMessages}
          onSend={sendChatMessage}
          userId={userId}
        />
      )}

      {/* 5. Pin Panel */}
      {state.showPins && (
        <PinPanel
          pins={pinHook.pins}
          userId={userId}
          isAdmin={isAdmin}
          placing={pinPlacing}
          onStartPlace={startPinPlacement}
          onCancelPlace={cancelPinPlacement}
          onDelete={pinHook.deletePin}
        />
      )}

      {/* 6. Settings panel */}
      <SettingsPanel
        open={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onChangeSettings={handleChangeSettings}
        participants={Array.from(state.participants.values())}
        isAdmin={isAdmin}
        onKick={handleKick}
        onInviteCopy={copyInviteLink}
        inviteCopied={inviteCopied}
      />

      {/* Status banners */}
      {liveKit.connecting && <StatusBanner color="#4f8ef7">Video verbinden...</StatusBanner>}
      {liveKit.error && <StatusBanner color="#ef4444">{liveKit.error}</StatusBanner>}
      {sdkError && <StatusBanner color="#ef4444">{sdkError}</StatusBanner>}

      {/* Loading overlay */}
      {!iframeLoaded && (
        <div style={{
          position: 'fixed', inset: 0,
          background: '#070809',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'white', fontSize: '18px', zIndex: 2000,
        }}>
          Tour wird geladen...
        </div>
      )}
    </div>
  );
}

function StatusBanner({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <div style={{
      position: 'fixed',
      top: '16px',
      left: '50%',
      transform: 'translateX(-50%)',
      background: `${color}22`,
      border: `1px solid ${color}55`,
      borderRadius: '8px',
      padding: '8px 16px',
      color,
      fontSize: '13px',
      zIndex: 500,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
    }}>
      {children}
    </div>
  );
}
