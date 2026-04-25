'use client';
import { useState, useCallback, useRef, useEffect } from 'react';
import type { RoomPin } from '@/types';

// Stem height for the Mattertag pin bubble (Matterport units ≈ metres)
const STEM_HEIGHT = 0.5;

export function usePins(
  sdk: any,
  sdkReady: boolean,
  userId: string,
  userName: string,
  publishPin: (pin: RoomPin) => void,
  unpublishPin: (pinId: string) => void,
) {
  const [pins, setPins]         = useState<RoomPin[]>([]);
  const tagSidsRef              = useRef<Map<string, string>>(new Map()); // pinId → mattertag sid
  const sdkRef                  = useRef(sdk);
  const intersectionRef         = useRef<{ position: { x: number; y: number; z: number }; normal?: { x: number; y: number; z: number } } | null>(null);
  useEffect(() => { sdkRef.current = sdk; });

  // Track where the pointer is hitting the 3D model so placePin can use the
  // actual surface position and normal instead of the camera's eye position.
  useEffect(() => {
    if (!sdkReady || !sdk?.Pointer?.intersection) return;
    const sub = sdk.Pointer.intersection.subscribe((data: any) => {
      if (data?.position && data.object !== 'intersectedobject.none') {
        intersectionRef.current = { position: data.position, normal: data.normal ?? undefined };
      }
    });
    return () => { try { sub?.cancel?.(); } catch { /* ignore */ } };
  }, [sdkReady, sdk]);

  const createTagForPin = useCallback(async (pin: RoomPin) => {
    const s = sdkRef.current;
    if (!s || tagSidsRef.current.has(pin.id)) return;

    try {
      let sid: string;
      const pos = pin.position;
      const n = pin.normal ?? { x: 0, y: 1, z: 0 };
      const stem = { x: n.x * STEM_HEIGHT, y: n.y * STEM_HEIGHT, z: n.z * STEM_HEIGHT };

      if (s.Mattertag?.add) {
        const [tagSid] = await s.Mattertag.add([{
          label:           pin.userName,
          description:     pin.text,
          anchorPosition:  pos,
          stemVector:      stem,
          color:           { r: 0.54, g: 0.36, b: 0.97 }, // purple
        }]);
        sid = tagSid;
      } else if (s.Tag?.add) {
        sid = await s.Tag.add({
          label:           pin.userName,
          description:     pin.text,
          anchorPosition:  pos,
          stemVector:      stem,
        });
      } else {
        return;
      }
      tagSidsRef.current.set(pin.id, sid);
    } catch (err) {
      console.warn('[usePins] createTag failed:', err);
    }
  }, []);

  const removeTagForPin = useCallback((pinId: string) => {
    const sid = tagSidsRef.current.get(pinId);
    const s   = sdkRef.current;
    if (!sid || !s) return;
    s.Mattertag?.remove?.(sid)?.catch?.(() => {});
    s.Tag?.remove?.([sid])?.catch?.(() => {});
    tagSidsRef.current.delete(pinId);
  }, []);

  // Called by Ably subscription (everyone, including the sender)
  const onPinAdded = useCallback((pin: RoomPin) => {
    setPins(prev => prev.some(p => p.id === pin.id) ? prev : [...prev, pin]);
    createTagForPin(pin);
  }, [createTagForPin]);

  const onPinRemoved = useCallback((pinId: string) => {
    setPins(prev => prev.filter(p => p.id !== pinId));
    removeTagForPin(pinId);
  }, [removeTagForPin]);

  // Place a pin at the current pointer intersection, falling back to the
  // provided camera position if no surface intersection is available.
  const placePin = useCallback((text: string, fallbackPosition: { x: number; y: number; z: number }) => {
    if (!text.trim()) return;
    const intersection = intersectionRef.current;
    const position = intersection?.position ?? fallbackPosition;
    const normal   = intersection?.normal;
    const pin: RoomPin = {
      id:        crypto.randomUUID(),
      userId,
      userName,
      text:      text.trim(),
      position,
      ...(normal ? { normal } : {}),
      timestamp: Date.now(),
    };
    publishPin(pin); // Ably echoes back → onPinAdded fires for everyone
  }, [userId, userName, publishPin]);

  const deletePin = useCallback((pinId: string) => {
    unpublishPin(pinId);
  }, [unpublishPin]);

  // When SDK becomes ready, recreate tags for any already-received pins (race condition)
  useEffect(() => {
    if (!sdkReady) return;
    for (const pin of pins) createTagForPin(pin);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sdkReady]);

  return { pins, placePin, deletePin, onPinAdded, onPinRemoved };
}
