'use client';
import { useState, useEffect, useRef } from 'react';
import type { RoomPin } from '@/types';

interface Props {
  pins: RoomPin[];
  userId: string;
  isAdmin: boolean;
  placing: boolean;
  onStartPlace: (text: string) => void;
  onCancelPlace: () => void;
  onDelete: (pinId: string) => void;
}

export function PinPanel({ pins, userId, isAdmin, placing, onStartPlace, onCancelPlace, onDelete }: Props) {
  const [text, setText] = useState('');
  const prevPlacingRef = useRef(placing);

  useEffect(() => {
    if (prevPlacingRef.current && !placing) {
      setText('');
    }
    prevPlacingRef.current = placing;
  }, [placing]);

  const startPlace = () => {
    if (!text.trim()) return;
    onStartPlace(text.trim());
  };

  const cancelPlace = () => {
    onCancelPlace();
    setText('');
  };

  return (
    <div style={{
      position: 'fixed',
      bottom: '90px',
      left: '16px',
      width: '270px',
      background: 'rgba(8,9,12,0.93)',
      backdropFilter: 'blur(16px)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: '12px',
      overflow: 'hidden',
      zIndex: 200,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      boxShadow: '0 8px 32px rgba(0,0,0,0.45)',
    }}>
      {/* Header */}
      <div style={{
        padding: '9px 12px',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
      }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
        <span style={{ fontSize: '11px', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
          Raum-Pins ({pins.length})
        </span>
      </div>

      {/* Input area */}
      <div style={{ padding: '9px 10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
        {!placing ? (
          /* Step 1: enter label and click + */
          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && startPlace()}
              placeholder="Beschriftung eingeben, dann + drücken…"
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.09)',
                borderRadius: '7px',
                color: '#dde3ec',
                fontSize: '12px',
                padding: '6px 9px',
                outline: 'none',
              }}
            />
            <button
              onClick={startPlace}
              disabled={!text.trim()}
              title="Pin-Modus aktivieren"
              style={{
                background: text.trim() ? 'rgba(139,92,246,0.22)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${text.trim() ? 'rgba(139,92,246,0.45)' : 'rgba(255,255,255,0.08)'}`,
                borderRadius: '7px',
                color: text.trim() ? '#a78bfa' : '#4b5563',
                width: '32px',
                fontSize: '18px',
                lineHeight: 1,
                cursor: text.trim() ? 'pointer' : 'default',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all 0.15s',
              }}
            >
              +
            </button>
          </div>
        ) : (
          /* Step 2: next click in the Matterport viewer places the pin */
          <div>
            <div style={{
              fontSize: '11px',
              color: '#a78bfa',
              marginBottom: '8px',
              lineHeight: 1.45,
              display: 'flex',
              gap: '6px',
              alignItems: 'flex-start',
            }}>
              <span style={{ fontSize: '14px', flexShrink: 0 }}>📍</span>
              <span>Klicke im Rundgang auf die gewünschte Stelle — der Pin wird dort platziert.</span>
            </div>
            <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '8px', fontStyle: 'italic' }}>
              „{text}"
            </div>
            <button
              onClick={cancelPlace}
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '7px',
                color: '#6b7280',
                fontSize: '12px',
                padding: '6px 10px',
                cursor: 'pointer',
                transition: 'all 0.15s',
                fontFamily: 'inherit',
              }}
            >
              Abbrechen
            </button>
          </div>
        )}
      </div>

      {/* Pin list */}
      <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
        {pins.length === 0 ? (
          <div style={{ padding: '14px 12px', color: '#374151', fontSize: '12px', textAlign: 'center', lineHeight: 1.5 }}>
            Noch keine Pins.<br/>
            <span style={{ color: '#4b5563' }}>Gib eine Beschriftung ein, drücke +, zeige auf eine Stelle und bestätige.</span>
          </div>
        ) : (
          [...pins].sort((a, b) => b.timestamp - a.timestamp).map(pin => (
            <div key={pin.id} style={{
              padding: '8px 10px',
              borderBottom: '1px solid rgba(255,255,255,0.04)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
            }}>
              <div style={{
                width: '7px', height: '7px',
                borderRadius: '50%',
                background: pin.userId === userId ? '#8b5cf6' : '#374151',
                marginTop: '4px',
                flexShrink: 0,
              }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '12px', color: '#dde3ec', lineHeight: 1.4, wordBreak: 'break-word' }}>
                  {pin.text}
                </div>
                <div style={{ fontSize: '10px', color: '#4b5563', marginTop: '2px' }}>
                  {pin.userName} · {new Date(pin.timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              {(pin.userId === userId || isAdmin) && (
                <button
                  onClick={() => onDelete(pin.id)}
                  title="Pin entfernen"
                  style={{
                    background: 'none', border: 'none',
                    color: '#4b5563', cursor: 'pointer',
                    padding: '1px 3px', fontSize: '15px',
                    lineHeight: 1, flexShrink: 0,
                    borderRadius: '3px', transition: 'color 0.1s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; }}
                  onMouseLeave={e => { e.currentTarget.style.color = '#4b5563'; }}
                >
                  ×
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
