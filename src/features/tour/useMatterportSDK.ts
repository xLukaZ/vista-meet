// Adaptiert von @superviz/matterport-plugin (BSD-2-Clause)
// Original: github.com/SuperViz/superviz/tree/main/packages/matterport
'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import type { CameraPose } from '@/types';

export function useMatterportSDK(
  modelId: string,
  onPoseChange?: (pose: CameraPose) => void,
) {
  const iframeRef    = useRef<HTMLIFrameElement>(null);
  const sdkRef       = useRef<any>(null);
  const poseSubRef   = useRef<any>(null);
  const poseRef      = useRef<CameraPose | null>(null);
  const onPoseChangeRef = useRef(onPoseChange);
  useEffect(() => { onPoseChangeRef.current = onPoseChange; });

  const [sdk, setSdk]                   = useState<any>(null);
  const [sdkReady, setSdkReady]         = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [error, setError]               = useState<string | null>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    // Self-hosted SDK Bundle is same-origin (served from /sdk-bundle/…), so
    // we can read MP_SDK directly off iframe.contentWindow. The Bundle's
    // showcase.html loads its scripts with `defer`, so MP_SDK may not be
    // attached at iframe.load — poll briefly.
    function waitForBundleSdk(): Promise<any> {
      const win = iframe!.contentWindow as any;
      if (win?.MP_SDK) return Promise.resolve(win.MP_SDK);
      return new Promise((resolve, reject) => {
        const started = Date.now();
        const i = setInterval(() => {
          const w = iframe!.contentWindow as any;
          if (w?.MP_SDK) { clearInterval(i); resolve(w.MP_SDK); return; }
          if (Date.now() - started > 15_000) {
            clearInterval(i);
            reject(new Error('MP_SDK not found on iframe.contentWindow after 15s — bundle not loaded?'));
          }
        }, 100);
      });
    }

    async function initSDK() {
      // Mark iframe as loaded immediately so the blocking overlay disappears
      // even if SDK connection takes a while or fails.
      setIframeLoaded(true);
      try {
        const MP_SDK = await waitForBundleSdk();
        console.log('[MP SDK] Bundle MP_SDK found on iframe.contentWindow');

        // Wrap connect() in a timeout — if it hangs (e.g. invalid key), fail fast
        const connectWithTimeout = () =>
          Promise.race([
            // Bundle SDK pattern: pass the iframe's window (or the iframe),
            // applicationKey, empty version string = negotiate maximum.
            MP_SDK.connect(
              iframe,
              process.env.NEXT_PUBLIC_MATTERPORT_KEY ?? '',
              '',
            ),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('MP_SDK.connect() timed out after 20s')), 20_000)
            ),
          ]);

        const mpSDK = await connectWithTimeout() as any;

        sdkRef.current = mpSDK;
        setSdk(mpSDK);
        console.log('[MP SDK] Connected!', mpSDK);
        console.log('[MP SDK] All top-level keys:', Object.keys(mpSDK));
        console.log('[MP SDK] Scene available:', !!mpSDK.Scene);
        console.log('[MP SDK] Tag available:', !!mpSDK.Tag, '| Mattertag:', !!mpSDK.Mattertag);
        console.log('[MP SDK] Camera.pose available:', !!mpSDK.Camera?.pose);

        // Matterport SDK: Camera.pose is an Observable — subscribe directly.
        // (No $ suffix — that's RxJS convention, not Matterport's)
        if (!mpSDK.Camera?.pose?.subscribe) {
          throw new Error('Camera.pose.subscribe not available — check SDK version');
        }

        poseSubRef.current = mpSDK.Camera.pose.subscribe((p: any) => {
          const pose: CameraPose = {
            position: { x: p.position.x, y: p.position.y, z: p.position.z },
            rotation: { x: p.rotation.x, y: p.rotation.y, z: 0 },
            mode: p.mode,
            sweep: p.sweep ?? '',
          };
          // Store in ref — no React re-render on every camera move.
          poseRef.current = pose;
          onPoseChangeRef.current?.(pose);
        });

        // Scene.createObjects is only safe after the model finishes loading.
        // Wait for App.Phase.PLAYING which signals the scene graph is ready.
        if (mpSDK.App?.state?.subscribe) {
          await new Promise<void>((resolve) => {
            const fallback = setTimeout(resolve, 15_000);
            const sub = mpSDK.App.state.subscribe((state: any) => {
              if (state.phase === mpSDK.App.Phase.PLAYING) {
                clearTimeout(fallback);
                try { sub?.cancel?.(); } catch { /* ignore */ }
                resolve();
              }
            });
          });
          console.log('[MP SDK] App.Phase.PLAYING — scene ready');
        } else {
          console.warn('[MP SDK] App.state not available, skipping phase wait');
        }

        setSdkReady(true);
      } catch (err) {
        setError(`Matterport SDK Fehler: ${err}`);
        console.error('Matterport SDK init failed:', err);
      }
    }

    iframe.addEventListener('load', initSDK);
    return () => {
      iframe.removeEventListener('load', initSDK);
      poseSubRef.current?.unsubscribe?.();
    };
  }, [modelId]);

  const teleportTo = useCallback(async (pose: CameraPose, smooth = true) => {
    if (!sdkRef.current) return;
    const currentSweep = poseRef.current?.sweep ?? '';
    const targetSweep  = pose.sweep ?? '';

    try {
      if (targetSweep && targetSweep !== currentSweep) {
        // Moving to a different sweep — use fly for a smooth transition.
        const transition = smooth ? 'transition.fly' : 'transition.instant';
        await sdkRef.current.Sweep.moveTo(targetSweep, {
          rotation: { x: pose.rotation.x, y: pose.rotation.y },
          transition,
        });
      } else {
        // Same sweep (or no sweep) — rotation-only update avoids restarting the
        // fly animation every tick, which is what causes follow-mode jitter.
        await sdkRef.current.Camera.setRotation(
          { x: pose.rotation.x, y: pose.rotation.y },
        );
      }
    } catch (err) {
      console.warn('teleportTo error:', err);
    }
  }, []);

  const moveToPosition = useCallback(async (position: { x: number; y: number; z: number }) => {
    if (!sdkRef.current) return;
    const sweeps = await sdkRef.current.Sweep.data$
      .pipe(sdkRef.current.Sweep.take(1))
      .toPromise();

    let nearest = sweeps[0];
    let minDist = Infinity;
    for (const sweep of sweeps) {
      const d = Math.sqrt(
        (sweep.position.x - position.x) ** 2 +
        (sweep.position.z - position.z) ** 2
      );
      if (d < minDist) { minDist = d; nearest = sweep; }
    }

    if (nearest) {
      await sdkRef.current.Sweep.moveTo(nearest.sid, {
        transition: sdkRef.current.Sweep.Transition.FLY,
      });
    }
  }, []);

  return {
    iframeRef,
    sdk,
    sdkReady,
    iframeLoaded,
    getCurrentPose: () => poseRef.current,
    error,
    teleportTo,
    moveToPosition,
  };
}
