// Adaptiert von @superviz/matterport-plugin (BSD-2-Clause)
// Original: github.com/SuperViz/superviz/tree/main/packages/matterport
'use client';
import { useEffect, useRef, useCallback } from 'react';
import type { RefObject } from 'react';
import type { Participant } from '@/types';

// pose.y in this scan is eye-level height; place avatar center at that height.
const EYE_HEIGHT = 0;

// mp.gltfLoader runs inside the Matterport iframe, so relative URLs resolve
// against Matterport's origin — always use absolute URLs.
function toAbsoluteUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
}

const GAZE_RAY_LENGTH = 6;   // metres
const GAZE_COLOR      = '#ff6633';

type Pose = { position: { x: number; y: number; z: number }; rotation: { x: number; y: number; z: number } };

// Drive gaze ray position/rotation via node transform.
// The GLB ray extends along local -Z. We build q = q_yaw * q_pitch so the
// ray follows the viewer's exact look direction (including looking at the floor/ceiling).
//
// Math: q_yaw  = (0, sin(ry/2), 0, cos(ry/2))
//       q_pitch = (sin(rx/2), 0, 0, cos(rx/2))
//       q = q_yaw * q_pitch  →  (cy·sx, sy·cx, −sy·sx, cy·cx)
function _updateGazeNode(node: any, _mesh: any, pose: Pose | null) {
  if (!pose || !node) return;
  node.position.set(pose.position.x, pose.position.y, pose.position.z);

  const ry = pose.rotation.y * Math.PI / 180;
  const rx = pose.rotation.x * Math.PI / 180;
  const cy = Math.cos(ry / 2), sy = Math.sin(ry / 2);
  const cx = Math.cos(rx / 2), sx = Math.sin(rx / 2);

  // Three.js quaternion.set(x, y, z, w)
  node.quaternion.set(cy * sx, sy * cx, -sy * sx, cy * cx);
}

// ─── Types ────────────────────────────────────────────────────────
interface AvatarNode {
  sceneObject: any;
  node: any;
  currentRotY: number;
  targetPos: { x: number; y: number; z: number };
  targetRot: { x: number; y: number; z: number };
}

interface GazeNode {
  sceneObject: any;
  node: any;
  line: any;
}

export function useAvatarEngine(
  sdk: any,
  sdkReady: boolean,
  iframeRef: RefObject<HTMLIFrameElement | null>,
) {
  const avatarsRef  = useRef<Map<string, AvatarNode>>(new Map());
  const gazeRef     = useRef<Map<string, GazeNode>>(new Map());
  const gazeVisible = useRef(true);
  const pendingRef  = useRef<Set<string>>(new Set()); // in-flight addAvatar calls
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lightsRef   = useRef<any>(null);

  // ─── Scene lighting ───────────────────────────────────────────
  // GLB models added via the loader don't receive the scan's IBL lighting
  // by default — add a dedicated ambient + directional light so avatars are visible.
  useEffect(() => {
    if (!sdkReady || !sdk?.Scene) return;
    if (typeof sdk.Scene.createObjects !== 'function') return;

    (async () => {
      try {
        const [obj] = await sdk.Scene.createObjects(1);

        const amb = obj.addNode();
        amb.addComponent('mp.ambientLight', {
          enabled:   true,
          color:     { r: 1, g: 1, b: 1 },
          intensity: 3,
        });
        amb.start();

        const dir = obj.addNode();
        dir.addComponent('mp.directionalLight', {
          enabled:   true,
          color:     { r: 1, g: 0.97, b: 0.92 },
          intensity: 2.5,
        });
        dir.position.set(2, 8, 4);
        dir.start();

        lightsRef.current = obj;
        console.log('[Avatar] scene lighting ready');
      } catch (e) {
        console.warn('[Avatar] lighting setup failed:', e);
      }
    })();

    return () => {
      try { lightsRef.current?.stop?.(); } catch { /* ignore */ }
      lightsRef.current = null;
    };
  }, [sdkReady, sdk]);

  // ─── Animation loop at 20 fps ────────────────────────────────
  // 60 fps through cross-origin postMessage would overwhelm the channel;
  // 20 fps is smooth enough for avatar movement.
  useEffect(() => {
    if (!sdkReady || !sdk) return;

    intervalRef.current = setInterval(() => {
      for (const [, avatar] of avatarsRef.current) {
        const p  = avatar.node.position;
        const tp = avatar.targetPos;
        const dx = tp.x - p.x;
        const dy = tp.y - p.y;
        const dz = tp.z - p.z;

        if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001 || Math.abs(dz) > 0.001) {
          p.set(p.x + dx * 0.25, p.y + dy * 0.25, p.z + dz * 0.25);
        }

        const targetY  = avatar.targetRot.y * Math.PI / 180 + Math.PI;
        const TWO_PI   = 2 * Math.PI;
        const rawDelta = targetY - avatar.currentRotY;
        const deltaY   = ((rawDelta % TWO_PI) + 3 * Math.PI) % TWO_PI - Math.PI;

        if (Math.abs(deltaY) > 0.001) {
          avatar.currentRotY += deltaY * 0.25;
          const hy = avatar.currentRotY / 2;
          avatar.node.quaternion.set(0, Math.sin(hy), 0, Math.cos(hy));
        }
      }
    }, 50);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [sdkReady, sdk]);

  // ─── Add avatar ───────────────────────────────────────────────
  const addAvatar = useCallback(async (participant: Participant) => {
    if (!sdk) { console.warn('[Avatar] sdk null'); return; }
    if (avatarsRef.current.has(participant.userId)) return;
    if (pendingRef.current.has(participant.userId)) return; // already being added
    if (!participant.pose) { console.warn('[Avatar] no pose for', participant.userName); return; }
    if (!participant.avatarUrl) return;

    pendingRef.current.add(participant.userId);

    const gltfUrl = toAbsoluteUrl(participant.avatarUrl);
    console.log('[Avatar] creating for', participant.userName, '| url:', gltfUrl);

    if (!sdk.Scene) {
      console.error('[Avatar] sdk.Scene not available — check SDK version / applicationKey');
      return;
    }

    const hasCreateObjects = typeof sdk.Scene.createObjects === 'function';
    const hasCreateNode    = typeof sdk.Scene.createNode    === 'function';

    if (!hasCreateObjects && !hasCreateNode) {
      console.error('[Avatar] no scene creation method found. sdk.Scene keys:', Object.keys(sdk.Scene));
      return;
    }

    // mp.gltfLoader runs in the SDK's iframe context — its Three.js objects are
    // compatible with the SDK renderer. app.gltfLoader (npm Three.js, main-page
    // context) causes cross-context TypedArray instanceof failures in WebGLAttributes.
    // GLBs must be pre-processed to plain (no Draco, no WebP) — see fix-avatar.mjs.
    const loaderComponent = 'mp.gltfLoader';
    console.log('[Avatar] using loader:', loaderComponent);

    try {
      let node: any;
      let sceneObject: any;

      if (hasCreateObjects) {
        const [obj] = await sdk.Scene.createObjects(1);
        sceneObject = obj;
        node = sceneObject.addNode();
      } else {
        const [n] = await sdk.Scene.createNode();
        node = n;
        sceneObject = node;
      }

      const floorY   = participant.pose.position.y - EYE_HEIGHT;
      // RPM avatars face +Z; Matterport camera faces -Z → add π so avatar faces viewer direction.
      const initialY = participant.pose.rotation.y * Math.PI / 180 + Math.PI;

      try {
        node.position.set(participant.pose.position.x, floorY, participant.pose.position.z);
        const hy = initialY / 2;
        node.quaternion.set(0, Math.sin(hy), 0, Math.cos(hy));
        node.scale.set(1, 1, 1);
      } catch (e) {
        console.warn('[Avatar] pre-start transform failed:', e);
      }

      node.addComponent(loaderComponent, { url: gltfUrl });

      node.start();

      try {
        node.position.set(participant.pose.position.x, floorY, participant.pose.position.z);
        const hy = initialY / 2;
        node.quaternion.set(0, Math.sin(hy), 0, Math.cos(hy));
      } catch { /* pre-start set handled it */ }

      // Disable Three.js raycasting on all avatar meshes so participants on the
      // same sweep point can still click-navigate through the avatar model.
      // The Bundle SDK is same-origin: node.obj3D (or node itself) exposes the
      // underlying Three.js Object3D whose traverse() lets us reach every mesh.
      setTimeout(() => {
        try {
          const root = (node.obj3D != null) ? node.obj3D : node;
          if (typeof root.traverse === 'function') {
            root.traverse((child: any) => {
              if (child.isMesh || child.isSkinnedMesh) {
                child.raycast = () => {};
              }
            });
          }
        } catch { /* ignore — SDK may not expose Three.js objects */ }
      }, 1500); // wait for mp.gltfLoader to finish its async GLB load

      avatarsRef.current.set(participant.userId, {
        sceneObject,
        node,
        currentRotY: initialY,
        targetPos: { x: participant.pose.position.x, y: floorY, z: participant.pose.position.z },
        targetRot: participant.pose.rotation,
      });

      console.log('[Avatar] done —', participant.userName,
        'at', participant.pose.position.x.toFixed(2), floorY.toFixed(2), participant.pose.position.z.toFixed(2));

      // ── Gaze ray — loaded as a GLB via mp.gltfLoader ────────────
      // sdk.Scene.register (custom components) is broken in this SDK bundle:
      // showcase.js activates components through its own pipeline that ignores
      // prototype methods. mp.gltfLoader is a built-in that reliably works.
      try {
        const gazeUrl = toAbsoluteUrl('/avatars/gaze-ray.glb');

        const hasCreateObjects2 = typeof sdk.Scene.createObjects === 'function';
        let gazeSceneObject: any;
        let gazeNode: any;
        if (hasCreateObjects2) {
          const [go] = await sdk.Scene.createObjects(1);
          gazeSceneObject = go;
          gazeNode = go.addNode();
        } else {
          const [gn] = await sdk.Scene.createNode();
          gazeNode = gn;
          gazeSceneObject = gn;
        }

        gazeNode.addComponent('mp.gltfLoader', { url: gazeUrl });
        const gs = gazeVisible.current ? 1 : 0;
        gazeNode.scale.set(gs, gs, gs);
        gazeNode.start();

        gazeRef.current.set(participant.userId, { sceneObject: gazeSceneObject, node: gazeNode, line: gazeNode });
        _updateGazeNode(gazeNode, null, participant.pose);
        console.log('[Gaze] ray placed for', participant.userName);
      } catch (e) {
        console.warn('[Avatar] gaze ray setup failed:', e);
      }
    } catch (err) {
      console.error('[Avatar] FAILED for', participant.userName, ':', err);
    } finally {
      pendingRef.current.delete(participant.userId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sdk]);

  const updateAvatar = useCallback((userId: string, pose: Participant['pose']) => {
    if (!pose) return;
    const avatar = avatarsRef.current.get(userId);
    if (!avatar) return;
    avatar.targetPos = { x: pose.position.x, y: pose.position.y - EYE_HEIGHT, z: pose.position.z };
    avatar.targetRot = pose.rotation;
    const gaze = gazeRef.current.get(userId);
    if (gaze) _updateGazeNode(gaze.node, gaze.line, pose);
  }, []);

  const removeAvatar = useCallback((userId: string) => {
    const avatar = avatarsRef.current.get(userId);
    if (!avatar) return;
    try { avatar.node?.stop(); }          catch { /* ignore */ }
    try { avatar.sceneObject?.stop?.(); } catch { /* ignore */ }
    avatarsRef.current.delete(userId);
    const gaze = gazeRef.current.get(userId);
    if (gaze) {
      try { gaze.node?.stop(); }          catch { /* ignore */ }
      try { gaze.sceneObject?.stop?.(); } catch { /* ignore */ }
      gazeRef.current.delete(userId);
    }
  }, []);

  const clearAllAvatars = useCallback(() => {
    for (const [userId] of avatarsRef.current) removeAvatar(userId);
  }, [removeAvatar]);

  const setGazeRaysVisible = useCallback((visible: boolean) => {
    gazeVisible.current = visible;
    const s = visible ? 1 : 0;
    for (const [, gaze] of gazeRef.current) {
      try { gaze.node?.scale?.set(s, s, s); } catch { /* ignore */ }
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => clearAllAvatars(), []);

  return { addAvatar, updateAvatar, removeAvatar, clearAllAvatars, setGazeRaysVisible };
}
