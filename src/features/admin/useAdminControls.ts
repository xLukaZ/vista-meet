'use client';
import { useEffect, useCallback, useRef } from 'react';
import type { CameraPose, AdminEvent } from '@/types';

interface UseAdminControlsOptions {
  isAdmin: boolean;
  getCurrentPose: () => CameraPose | null;
  teleportTo: (pose: CameraPose) => void;
  publishAdminEvent: (type: AdminEvent['type'], payload: any) => void;
  onAdminEvent: (event: AdminEvent) => void;
}

export function useAdminControls({
  isAdmin, getCurrentPose, teleportTo, publishAdminEvent, onAdminEvent,
}: UseAdminControlsOptions) {
  const followIntervalRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastFollowSweepRef = useRef<string>('');
  const onAdminEventRef    = useRef(onAdminEvent);
  useEffect(() => { onAdminEventRef.current = onAdminEvent; });

  const gatherAll = useCallback(() => {
    const pose = getCurrentPose();
    if (!isAdmin || !pose) return;
    publishAdminEvent('gather', { pose });
  }, [isAdmin, getCurrentPose, publishAdminEvent]);

  const startFollowMode = useCallback(() => {
    if (!isAdmin) return;
    // Notify locally so the admin's own UI updates (Ably filters own messages)
    onAdminEventRef.current({ type: 'follow:start', payload: {}, senderId: 'local', timestamp: Date.now() });
    publishAdminEvent('follow:start', {});

    lastFollowSweepRef.current = '';
    followIntervalRef.current = setInterval(() => {
      const pose = getCurrentPose();
      if (!pose) return;
      // Always broadcast rotation so followers track the camera smoothly.
      // Broadcast at 300 ms — fast enough to feel live, slow enough to let
      // the Matterport fly animation finish before the next update arrives.
      publishAdminEvent('follow:pose', { pose });
    }, 300);
  }, [isAdmin, getCurrentPose, publishAdminEvent]);

  const stopFollowMode = useCallback(() => {
    if (!isAdmin) return;
    if (followIntervalRef.current) clearInterval(followIntervalRef.current);
    // Notify locally so the admin's own UI updates
    onAdminEventRef.current({ type: 'follow:stop', payload: {}, senderId: 'local', timestamp: Date.now() });
    publishAdminEvent('follow:stop', {});
  }, [isAdmin, publishAdminEvent]);

  const goToParticipant = useCallback((participantPose: CameraPose) => {
    teleportTo(participantPose);
  }, [teleportTo]);

  useEffect(() => {
    return () => {
      if (followIntervalRef.current) clearInterval(followIntervalRef.current);
    };
  }, []);

  return { gatherAll, startFollowMode, stopFollowMode, goToParticipant };
}
