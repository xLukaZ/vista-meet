'use client';
import { useEffect, useRef, useCallback, useState } from 'react';
import * as Ably from 'ably';
import type { CameraPose, Participant, AdminEvent, ChatMessage, Reaction, RoomPin } from '@/types';

// Registered once at module load in the capture phase so it runs before
// Next.js's dev-mode error overlay listener (which uses bubble phase).
// stopImmediatePropagation() prevents Next.js from ever seeing the event.
if (typeof window !== 'undefined') {
  window.addEventListener(
    'unhandledrejection',
    (event: PromiseRejectionEvent) => {
      const msg: string = event.reason?.message ?? String(event.reason ?? '');
      if (msg.includes('Connection closed') || msg.includes('connection closed')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true, // capture phase — fires before bubble-phase listeners
  );
}

interface UsePresenceSyncOptions {
  roomId: string;
  userId: string;
  userName: string;
  avatarUrl?: string;
  isAdmin: boolean;
  isMuted?: boolean;
  isCamOff?: boolean;
  onParticipantUpdate: (participant: Participant) => void;
  onParticipantLeave:  (userId: string) => void;
  onAdminEvent:        (event: AdminEvent) => void;
  onChatMessage:       (message: ChatMessage) => void;
  onReaction?:         (reaction: Reaction) => void;
  onPinAdd?:           (pin: RoomPin) => void;
  onPinRemove?:        (pinId: string) => void;
}

export function usePresenceSync({
  roomId, userId, userName, avatarUrl, isAdmin, isMuted, isCamOff,
  onParticipantUpdate, onParticipantLeave, onAdminEvent, onChatMessage, onReaction,
  onPinAdd, onPinRemove,
}: UsePresenceSyncOptions) {
  const clientRef  = useRef<Ably.Realtime | null>(null);
  const channelRef = useRef<Ably.RealtimeChannel | null>(null);
  const lastPoseSendRef = useRef<number>(0);
  const muteStatusRef   = useRef({ isMuted: false, isCamOff: false });
  const [ablyCon, setAblyCon] = useState(false);

  // Keep callback refs up-to-date on every render so the Ably subscriptions
  // (created once) always call the latest version — avoids stale closures.
  const cbRef = useRef({ onParticipantUpdate, onParticipantLeave, onAdminEvent, onChatMessage, onReaction, onPinAdd, onPinRemove });
  useEffect(() => {
    cbRef.current = { onParticipantUpdate, onParticipantLeave, onAdminEvent, onChatMessage, onReaction, onPinAdd, onPinRemove };
  });
  useEffect(() => {
    muteStatusRef.current = { isMuted: isMuted ?? false, isCamOff: isCamOff ?? false };
  });

  useEffect(() => {
    if (!userId) return;

    const client = new Ably.Realtime({
      authUrl: `/api/ably-token?clientId=${encodeURIComponent(userId)}`,
      clientId: userId,
      autoConnect: true,
    });

    clientRef.current = client;
    const channel = client.channels.get(`room:${roomId}`);
    channelRef.current = channel;

    // All Ably async operations can reject with "Connection closed" if cleanup
    // runs before they complete — attach .catch() to every one.
    channel.presence.enter({
      userName, avatarUrl, isAdmin,
      pose: null, isMuted: false, isCamOff: false,
    }).catch(() => {});

    (channel.presence.subscribe('update', (msg: any) => {
      if (msg.clientId === userId) return;
      cbRef.current.onParticipantUpdate({
        userId:    msg.clientId,
        userName:  msg.data.userName,
        avatarUrl: msg.data.avatarUrl,
        isAdmin:   msg.data.isAdmin,
        pose:      msg.data.pose,
        isOnline:  true,
        isMuted:   msg.data.isMuted,
        isCamOff:  msg.data.isCamOff,
      });
    }) as unknown as Promise<unknown>)?.catch?.(() => {});

    (channel.presence.subscribe('leave', (msg: any) => {
      cbRef.current.onParticipantLeave(msg.clientId);
    }) as unknown as Promise<unknown>)?.catch?.(() => {});

    // 'enter' fires for members joining after us; 'present' fires during the
    // initial SYNC delivering members already in the channel when we attached.
    // Without 'present', anyone already in the room is invisible until they move.
    const handleEnterOrPresent = (msg: any) => {
      if (msg.clientId === userId) return;
      cbRef.current.onParticipantUpdate({
        userId:    msg.clientId,
        userName:  msg.data.userName,
        avatarUrl: msg.data.avatarUrl,
        isAdmin:   msg.data.isAdmin,
        pose:      msg.data.pose,
        isOnline:  true,
      });
    };

    (channel.presence.subscribe('enter',   handleEnterOrPresent) as unknown as Promise<unknown>)?.catch?.(() => {});
    (channel.presence.subscribe('present', handleEnterOrPresent) as unknown as Promise<unknown>)?.catch?.(() => {});

    (channel.subscribe('admin:event', (msg: any) => {
      if (msg.data.senderId !== userId) cbRef.current.onAdminEvent(msg.data as AdminEvent);
    }) as unknown as Promise<unknown>)?.catch?.(() => {});

    (channel.subscribe('chat:message', (msg: any) => {
      cbRef.current.onChatMessage(msg.data as ChatMessage);
    }) as unknown as Promise<unknown>)?.catch?.(() => {});

    (channel.subscribe('reaction:event', (msg: any) => {
      cbRef.current.onReaction?.(msg.data as Reaction);
    }) as unknown as Promise<unknown>)?.catch?.(() => {});

    (channel.subscribe('pin:add', (msg: any) => {
      cbRef.current.onPinAdd?.(msg.data as RoomPin);
    }) as unknown as Promise<unknown>)?.catch?.(() => {});

    (channel.subscribe('pin:remove', (msg: any) => {
      cbRef.current.onPinRemove?.(msg.data.pinId as string);
    }) as unknown as Promise<unknown>)?.catch?.(() => {});

    client.connection.on('connected', () => {
      setAblyCon(true);
      console.log('Ably verbunden');
    });
    client.connection.on('disconnected', () => setAblyCon(false));

    return () => {
      channel.unsubscribe();
      try { client.close(); } catch { /* sync close error */ }
      clientRef.current = null;
      channelRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, userId]);

  // Max 10×/Sekunde broadcasten — immer isMuted/isCamOff mitsenden
  const publishPose = useCallback((pose: CameraPose) => {
    const now = Date.now();
    if (now - lastPoseSendRef.current < 100) return;
    lastPoseSendRef.current = now;
    channelRef.current?.presence.update({
      userName, avatarUrl, isAdmin, pose,
      isMuted: muteStatusRef.current.isMuted,
      isCamOff: muteStatusRef.current.isCamOff,
    })?.catch?.(() => {});
  }, [userName, avatarUrl, isAdmin]);

  // Sofort Status senden (kein Throttle) — für Mute/Cam-Änderungen
  const publishMuteState = useCallback(() => {
    channelRef.current?.presence.update({
      userName, avatarUrl, isAdmin, pose: null,
      isMuted: muteStatusRef.current.isMuted,
      isCamOff: muteStatusRef.current.isCamOff,
    })?.catch?.(() => {});
  }, [userName, avatarUrl, isAdmin]);

  const publishAdminEvent = useCallback((type: AdminEvent['type'], payload: any) => {
    channelRef.current?.publish('admin:event', {
      type, payload, senderId: userId, timestamp: Date.now(),
    } satisfies AdminEvent);
  }, [userId]);

  const sendChatMessage = useCallback((text: string) => {
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      userId, userName, text,
      timestamp: Date.now(),
    };
    channelRef.current?.publish('chat:message', msg);
  }, [userId, userName]);

  const publishPin = useCallback((pin: RoomPin) => {
    channelRef.current?.publish('pin:add', pin);
  }, []);

  const unpublishPin = useCallback((pinId: string) => {
    channelRef.current?.publish('pin:remove', { pinId });
  }, []);

  const sendReaction = useCallback((emoji: string) => {
    const reaction: Reaction = {
      id: crypto.randomUUID(),
      userId, userName, emoji,
      timestamp: Date.now(),
    };
    // Ably echoes messages back to the publisher, so onReaction fires via the
    // subscription — no need to call it locally (would cause a duplicate key).
    channelRef.current?.publish('reaction:event', reaction);
  }, [userId, userName]);

  return {
    ablyCon,
    publishPose,
    publishMuteState,
    publishAdminEvent,
    sendChatMessage,
    sendReaction,
    publishPin,
    unpublishPin,
  };
}
