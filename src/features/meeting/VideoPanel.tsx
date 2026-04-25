'use client';
import { useState, useCallback } from 'react';
import { Room, RemoteParticipant } from 'livekit-client';
import { ParticipantTile } from './ParticipantTile';
import type { Reaction } from '@/types';

interface Props {
  room: Room;
  participants: RemoteParticipant[];
  isAdmin: boolean;
  reactions: Reaction[];
  onBringHere: (userId: string) => void;
  onGoTo: (userId: string) => void;
}

export function VideoPanel({ room, participants, isAdmin, reactions, onBringHere, onGoTo }: Props) {
  const [collapsed, setCollapsed]     = useState(false);
  const [fullscreen, setFullscreen]   = useState(false);
  const [featuredId, setFeaturedId]   = useState<string | null>(null);

  const allParticipants = [
    { p: room.localParticipant, isLocal: true },
    ...participants.map(p => ({ p, isLocal: false })),
  ];
  const totalCount = allParticipants.length;

  const featuredIdx = featuredId
    ? allParticipants.findIndex(x => x.p.identity === featuredId)
    : 0;
  const safeIdx  = featuredIdx >= 0 ? featuredIdx : 0;
  const featured = allParticipants[safeIdx];
  const strip    = allParticipants.filter((_, i) => i !== safeIdx);

  const swapFeatured = useCallback((id: string) => setFeaturedId(id), []);

  return (
    <>
      {/* ── Side panel ─────────────────────────────────────────── */}
      <div style={{
        position: 'fixed',
        top: '16px',
        right: '16px',
        width: '235px',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 100,
        background: 'rgba(8,9,12,0.88)',
        backdropFilter: 'blur(14px)',
        border: '1px solid rgba(255,255,255,0.07)',
        borderRadius: '12px',
        overflow: 'hidden',
      }}>
        {/* Header — click anywhere to toggle */}
        <div
          onClick={() => setCollapsed(c => !c)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 10px',
            borderBottom: collapsed ? 'none' : '1px solid rgba(255,255,255,0.06)',
            flexShrink: 0,
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <span style={{ fontSize: '11px', fontWeight: 600, color: '#6b7280', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Video · {totalCount}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {collapsed && (
              <span style={{ fontSize: '11px', color: '#4b5563' }}>
                {totalCount} Teilnehmer
              </span>
            )}
            {/* Chevron: up when expanded (collapse action), down when collapsed (expand action) */}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
              {collapsed
                ? <polyline points="6 9 12 15 18 9"/>
                : <polyline points="18 15 12 9 6 15"/>
              }
            </svg>
          </div>
        </div>

        {/* Tiles — hidden when collapsed */}
        {!collapsed && (
          <div style={{
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}>
            {allParticipants.map(({ p, isLocal }) => (
              <ParticipantTile
                key={p.identity}
                participant={p}
                isLocal={isLocal}
                isAdmin={isAdmin}
                reactions={reactions}
                onBringHere={!isLocal ? () => onBringHere(p.identity) : undefined}
                onGoTo={!isLocal ? () => onGoTo(p.identity) : undefined}
                onClick={() => { if (!isLocal) setFullscreen(true); }}
              />
            ))}

            {totalCount > 1 && (
              <button
                onClick={() => setFullscreen(true)}
                style={{
                  padding: '5px',
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: '6px',
                  color: '#6b7280',
                  fontSize: '11px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  marginTop: '2px',
                }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="15 3 21 3 21 9"/>
                  <polyline points="9 21 3 21 3 15"/>
                  <line x1="21" y1="3" x2="14" y2="10"/>
                  <line x1="3" y1="21" x2="10" y2="14"/>
                </svg>
                Vollbild
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Fullscreen overlay ──────────────────────────────────── */}
      {fullscreen && (
        <div style={{
          position: 'fixed', inset: 0,
          background: 'rgba(4,5,7,0.96)',
          zIndex: 2000,
          display: 'flex',
          flexDirection: 'column',
          padding: '20px',
          gap: '12px',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexShrink: 0,
          }}>
            <span style={{ color: '#9ba8bb', fontSize: '14px', fontWeight: 600 }}>
              Teilnehmer ({totalCount})
            </span>
            <button
              onClick={() => setFullscreen(false)}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '6px 12px',
                color: '#9ba8bb',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Schließen
            </button>
          </div>

          {/* Featured participant — fills available vertical space */}
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', borderRadius: '10px' }}>
            <ParticipantTile
              participant={featured.p}
              isLocal={featured.isLocal}
              isAdmin={isAdmin}
              reactions={reactions}
              onBringHere={!featured.isLocal ? () => onBringHere(featured.p.identity) : undefined}
              onGoTo={!featured.isLocal ? () => onGoTo(featured.p.identity) : undefined}
              fillHeight
            />
          </div>

          {/* Horizontal strip of remaining participants */}
          {strip.length > 0 && (
            <div style={{
              display: 'flex',
              gap: '8px',
              height: '120px',
              flexShrink: 0,
              overflowX: 'auto',
              overflowY: 'hidden',
            }}>
              {strip.map(({ p, isLocal }) => (
                <div
                  key={p.identity}
                  onClick={() => swapFeatured(p.identity)}
                  title="Klicken um groß anzuzeigen"
                  style={{
                    width: '160px',
                    height: '120px',
                    flexShrink: 0,
                    cursor: 'pointer',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    outline: '2px solid transparent',
                    transition: 'outline-color 0.15s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.outlineColor = 'rgba(139,92,246,0.6)'; }}
                  onMouseLeave={e => { e.currentTarget.style.outlineColor = 'transparent'; }}
                >
                  <ParticipantTile
                    participant={p}
                    isLocal={isLocal}
                    isAdmin={isAdmin}
                    reactions={reactions}
                    onBringHere={!isLocal ? () => onBringHere(p.identity) : undefined}
                    onGoTo={!isLocal ? () => onGoTo(p.identity) : undefined}
                    fillHeight
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
