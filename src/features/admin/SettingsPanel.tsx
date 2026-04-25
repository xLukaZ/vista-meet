'use client';
import type { Participant, RoomSettings } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  settings: RoomSettings;
  onChangeSettings: (patch: Partial<RoomSettings>) => void;
  participants: Participant[];
  isAdmin: boolean;
  onKick: (userId: string) => void;
  onInviteCopy: () => void;
  inviteCopied: boolean;
}

export function SettingsPanel({
  open, onClose, settings, onChangeSettings,
  participants, isAdmin, onKick, onInviteCopy, inviteCopied,
}: Props) {
  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          zIndex: 1200,
        }}
      />

      {/* Panel */}
      <div style={{
        position: 'fixed',
        top: 0, right: 0, bottom: 0,
        width: '300px',
        background: 'rgba(8,9,12,0.97)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRight: 'none',
        zIndex: 1300,
        display: 'flex',
        flexDirection: 'column',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        boxShadow: '-8px 0 32px rgba(0,0,0,0.5)',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          flexShrink: 0,
        }}>
          <span style={{ fontSize: '15px', fontWeight: 700, color: '#dde3ec' }}>
            Einstellungen
          </span>
          <button onClick={onClose} style={closeBtnStyle}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* ─── Darstellung ─────────────────────────────── */}
          <Section title="Darstellung">
            <Toggle
              label="3D-Avatare"
              description="Teilnehmer als 3D-Figuren anzeigen"
              value={settings.avatarsEnabled}
              onChange={v => onChangeSettings({ avatarsEnabled: v })}
            />
            <Toggle
              label="Blick-Linien"
              description="Zeige wohin andere schauen"
              value={settings.gazeRaysEnabled}
              onChange={v => onChangeSettings({ gazeRaysEnabled: v })}
            />
          </Section>

          {/* ─── Audio ───────────────────────────────────── */}
          <Section title="Audio">
            <Toggle
              label="Räumliches Audio"
              description="Lautstärke nach Entfernung anpassen"
              value={settings.spatialAudioEnabled}
              onChange={v => onChangeSettings({ spatialAudioEnabled: v })}
            />
          </Section>

          {/* ─── Interaktion ─────────────────────────────── */}
          <Section title="Interaktion">
            <Toggle
              label="Reaktionen"
              description="Emoji-Reaktionen senden & empfangen"
              value={settings.reactionsEnabled}
              onChange={v => onChangeSettings({ reactionsEnabled: v })}
            />
          </Section>

          {/* ─── Raum (Admin) ────────────────────────────── */}
          {isAdmin && (
            <Section title="Raum verwalten">
              <button
                onClick={onInviteCopy}
                style={{
                  width: '100%',
                  padding: '9px 14px',
                  background: inviteCopied ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${inviteCopied ? 'rgba(34,197,94,0.3)' : 'rgba(255,255,255,0.1)'}`,
                  borderRadius: '8px',
                  color: inviteCopied ? '#4ade80' : '#9ba8bb',
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'all 0.15s',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                </svg>
                {inviteCopied ? 'Link kopiert!' : 'Einladungslink kopieren'}
              </button>

              {participants.length > 0 && (
                <div style={{ marginTop: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Teilnehmer kicken
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
                    {participants.map(p => (
                      <div key={p.userId} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '6px 8px',
                        background: 'rgba(255,255,255,0.03)',
                        borderRadius: '6px',
                      }}>
                        <span style={{ fontSize: '13px', color: '#9ba8bb' }}>
                          {p.userName}{p.isAdmin && ' 👑'}
                        </span>
                        {!p.isAdmin && (
                          <button
                            onClick={() => onKick(p.userId)}
                            style={{
                              background: 'rgba(239,68,68,0.1)',
                              border: '1px solid rgba(239,68,68,0.25)',
                              borderRadius: '5px',
                              padding: '3px 8px',
                              color: '#f87171',
                              fontSize: '11px',
                              cursor: 'pointer',
                            }}
                          >
                            Kicken
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Section>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Sub-components ───────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{
        fontSize: '11px', fontWeight: 600, color: '#4b5563',
        textTransform: 'uppercase', letterSpacing: '0.07em',
        marginBottom: '10px',
      }}>
        {title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {children}
      </div>
    </div>
  );
}

function Toggle({
  label, description, value, onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div
      onClick={() => onChange(!value)}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 12px',
        background: 'rgba(255,255,255,0.03)',
        borderRadius: '8px',
        cursor: 'pointer',
        gap: '12px',
        userSelect: 'none',
      }}
    >
      <div>
        <div style={{ fontSize: '13px', fontWeight: 500, color: '#dde3ec' }}>{label}</div>
        <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '1px' }}>{description}</div>
      </div>

      {/* Toggle pill */}
      <div style={{
        width: '36px', height: '20px',
        background: value ? '#8b5cf6' : 'rgba(255,255,255,0.1)',
        borderRadius: '10px',
        position: 'relative',
        flexShrink: 0,
        transition: 'background 0.2s',
      }}>
        <div style={{
          position: 'absolute',
          top: '2px',
          left: value ? '18px' : '2px',
          width: '16px', height: '16px',
          background: 'white',
          borderRadius: '50%',
          transition: 'left 0.2s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
        }} />
      </div>
    </div>
  );
}

const closeBtnStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: '6px',
  padding: '5px',
  color: '#6b7280',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
