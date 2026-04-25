'use client';
import { useEffect } from 'react';
import type { RemoteParticipant } from 'livekit-client';
import type { CameraPose } from '@/types';

// Full volume within MIN_DIST metres, linear falloff to 0 at MAX_DIST
const MIN_DIST = 1.5;
const MAX_DIST = 14;

export function useSpatialAudio(
  enabled: boolean,
  participants: RemoteParticipant[],
  getLocalPose: () => CameraPose | null,
  getRemotePose: (userId: string) => CameraPose | undefined,
) {
  useEffect(() => {
    if (!enabled) {
      participants.forEach(p => p.setVolume(1));
      return;
    }

    const id = setInterval(() => {
      const local = getLocalPose();
      if (!local) return;

      participants.forEach(p => {
        const remote = getRemotePose(p.identity);
        if (!remote) { p.setVolume(1); return; }

        const dx = local.position.x - remote.position.x;
        const dy = local.position.y - remote.position.y;
        const dz = local.position.z - remote.position.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        const vol = dist <= MIN_DIST
          ? 1
          : Math.max(0, 1 - (dist - MIN_DIST) / (MAX_DIST - MIN_DIST));

        p.setVolume(vol);
      });
    }, 250);

    return () => {
      clearInterval(id);
      participants.forEach(p => p.setVolume(1));
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, participants]);
}
