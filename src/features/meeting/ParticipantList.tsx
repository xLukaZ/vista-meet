'use client';
import type { Participant } from '@/types';

interface Props {
  participants: Participant[];
  isAdmin: boolean;
  onGoTo: (participant: Participant) => void;
}

export function ParticipantList({ participants, isAdmin, onGoTo }: Props) {
  return (
    <div style={{
      position: 'fixed',
      right: '196px',
      top: '16px',
      width: '200px',
      background: 'rgba(10, 12, 16, 0.92)',
      backdropFilter: 'blur(16px)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: '12px',
      zIndex: 100,
      overflow: 'hidden',
    }}>
      <div style={{
        padding: '10px 14px',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        fontSize: '12px',
        fontWeight: 600,
        color: '#6b7280',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
      }}>
        Teilnehmer ({participants.length + 1})
      </div>

      <div style={{ padding: '6px', maxHeight: '300px', overflowY: 'auto' }}>
        {participants.map(p => (
          <div
            key={p.userId}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 8px',
              borderRadius: '6px',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <div style={{
                width: '8px', height: '8px',
                borderRadius: '50%',
                background: p.isOnline ? '#22c55e' : '#6b7280',
                flexShrink: 0,
              }} />
              <span style={{
                fontSize: '13px',
                color: '#dde3ec',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}>
                {p.userName}
                {p.isAdmin && ' 👑'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
              {p.isMuted && <span title="Stumm" style={{ fontSize: '11px' }}>🔇</span>}
              {p.isCamOff && <span title="Kamera aus" style={{ fontSize: '11px' }}>📵</span>}
              {isAdmin && (
                <button
                  onClick={() => onGoTo(p)}
                  title="Zu dieser Person springen"
                  style={{
                    background: 'none',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '4px',
                    padding: '2px 5px',
                    color: '#6b7280',
                    fontSize: '11px',
                    cursor: 'pointer',
                  }}
                >
                  →
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
