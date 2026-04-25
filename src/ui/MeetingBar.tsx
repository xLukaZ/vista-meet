'use client';
import { useState } from 'react';

interface Props {
  isMuted: boolean;
  isCamOff: boolean;
  isSharing: boolean;
  isAdmin: boolean;
  isFollowActive: boolean;
  timer: string;
  showChat: boolean;
  showPins: boolean;
  onToggleMute: () => void;
  onToggleCam: () => void;
  onToggleShare: () => void;
  onGatherAll?: () => void;
  onStartFollow?: () => void;
  onStopFollow?: () => void;
  onToggleChat: () => void;
  onTogglePins: () => void;
  onOpenSettings: () => void;
  onSendReaction: (emoji: string) => void;
  onLeave: () => void;
}

// ─── SVG Icons ───────────────────────────────────────────────────
const MicOnIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
    <line x1="12" y1="19" x2="12" y2="22"/>
    <line x1="9" y1="22" x2="15" y2="22"/>
  </svg>
);
const MicOffIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="2" y1="2" x2="22" y2="22"/>
    <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/>
    <path d="M5 10v2a7 7 0 0 0 12 5"/>
    <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/>
    <path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>
    <line x1="12" y1="19" x2="12" y2="22"/>
    <line x1="9" y1="22" x2="15" y2="22"/>
  </svg>
);
const CamOnIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="23 7 16 12 23 17 23 7"/>
    <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
  </svg>
);
const CamOffIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="2" y1="2" x2="22" y2="22"/>
    <path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L23 7v10"/>
    <path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2l10 10z"/>
  </svg>
);
const ShareIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
    <line x1="8" y1="21" x2="16" y2="21"/>
    <line x1="12" y1="17" x2="12" y2="21"/>
    <polyline points="8 9 12 5 16 9"/>
    <line x1="12" y1="5" x2="12" y2="13"/>
  </svg>
);
const GatherIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>
    <path d="M12 12c-5.33 0-8 2.67-8 4v2h16v-2c0-1.33-2.67-4-8-4z"/>
    <path d="M18 8l3-3m0 0l-3-3m3 3H16"/>
    <path d="M6 8L3 5m0 0l3-3M3 5h5"/>
  </svg>
);
const FollowIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
);
const ChatIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
  </svg>
);
const SettingsIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>
);
const LeaveIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.42 19.42 0 0 1 4.43 9.88a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.34 1h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.32 8.91"/>
    <line x1="23" y1="1" x2="1" y2="23"/>
  </svg>
);

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '👏', '🔥'];

export function MeetingBar({
  isMuted, isCamOff, isSharing, isAdmin, isFollowActive, timer,
  showChat, showPins,
  onToggleMute, onToggleCam, onToggleShare,
  onGatherAll, onStartFollow, onStopFollow,
  onToggleChat, onTogglePins, onOpenSettings,
  onSendReaction, onLeave,
}: Props) {
  const [showReactions, setShowReactions] = useState(false);

  return (
    <div style={{
      position: 'fixed',
      bottom: '20px',
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      alignItems: 'center',
      gap: '2px',
      background: 'rgba(8,9,12,0.92)',
      backdropFilter: 'blur(20px)',
      border: '1px solid rgba(255,255,255,0.07)',
      borderRadius: '16px',
      padding: '8px 12px',
      zIndex: 1000,
      boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
    }}>
      {/* Timer */}
      <div style={{
        padding: '0 10px',
        color: '#4b5563',
        fontSize: '12px',
        fontWeight: 600,
        letterSpacing: '0.05em',
        minWidth: '44px',
        textAlign: 'center',
        fontVariantNumeric: 'tabular-nums',
      }}>
        {timer}
      </div>

      <Divider />

      {/* Mic */}
      <BarButton
        onClick={onToggleMute}
        active={!isMuted}
        danger={isMuted}
        label={isMuted ? 'Stumm' : 'Mikro'}
        title={isMuted ? 'Mikro an' : 'Stumm schalten'}
      >
        {isMuted ? <MicOffIcon /> : <MicOnIcon />}
      </BarButton>

      {/* Camera */}
      <BarButton
        onClick={onToggleCam}
        active={!isCamOff}
        danger={isCamOff}
        label={isCamOff ? 'Kamera' : 'Kamera'}
        title={isCamOff ? 'Kamera an' : 'Kamera aus'}
      >
        {isCamOff ? <CamOffIcon /> : <CamOnIcon />}
      </BarButton>

      {/* Screen Share */}
      <BarButton
        onClick={onToggleShare}
        active={isSharing}
        label="Teilen"
        title={isSharing ? 'Teilen stoppen' : 'Bildschirm teilen'}
      >
        <ShareIcon />
      </BarButton>

      {/* Reactions */}
      <div style={{ position: 'relative' }}>
        <BarButton
          onClick={() => setShowReactions(r => !r)}
          active={showReactions}
          label="Reaktion"
          title="Reaktion senden"
        >
          <span style={{ fontSize: '15px', lineHeight: 1 }}>😊</span>
        </BarButton>
        {showReactions && (
          <div style={{
            position: 'absolute',
            bottom: 'calc(100% + 10px)',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(12,13,16,0.96)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
            padding: '8px',
            display: 'flex',
            gap: '4px',
            zIndex: 10,
            boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
          }}>
            {REACTION_EMOJIS.map(emoji => (
              <button
                key={emoji}
                onClick={() => { onSendReaction(emoji); setShowReactions(false); }}
                style={{
                  background: 'none', border: 'none',
                  fontSize: '22px', cursor: 'pointer',
                  padding: '4px 6px',
                  borderRadius: '8px',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'none')}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {isAdmin && (
        <>
          <Divider />

          {/* Gather All */}
          <BarButton
            onClick={onGatherAll}
            active={false}
            accent
            label="Alle zu mir"
            title="Alle Teilnehmer zu mir bringen"
          >
            <GatherIcon />
          </BarButton>

          {/* Follow Mode */}
          <BarButton
            onClick={isFollowActive ? onStopFollow : onStartFollow}
            active={isFollowActive}
            accent
            label={isFollowActive ? 'Folge-Modus' : 'Folge-Modus'}
            title={isFollowActive ? 'Folge-Modus stoppen' : 'Folge-Modus starten'}
          >
            <FollowIcon />
          </BarButton>
        </>
      )}

      <Divider />

      {/* Pins */}
      <BarButton
        onClick={onTogglePins}
        active={showPins}
        label="Pins"
        title="Raum-Pins setzen"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
      </BarButton>

      {/* Chat */}
      <BarButton
        onClick={onToggleChat}
        active={showChat}
        label="Chat"
        title="Chat öffnen"
      >
        <ChatIcon />
      </BarButton>

      {/* Settings */}
      <BarButton
        onClick={onOpenSettings}
        active={false}
        label="Einstellungen"
        title="Einstellungen"
      >
        <SettingsIcon />
      </BarButton>

      <Divider />

      {/* Leave */}
      <BarButton
        onClick={onLeave}
        active={false}
        danger
        label="Verlassen"
        title="Meeting verlassen"
      >
        <LeaveIcon />
      </BarButton>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────

function Divider() {
  return <div style={{ width: '1px', height: '32px', background: 'rgba(255,255,255,0.07)', margin: '0 4px' }} />;
}

function BarButton({
  children, onClick, active, danger, accent, label, title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  active: boolean;
  danger?: boolean;
  accent?: boolean;
  label: string;
  title?: string;
}) {
  const bg = danger
    ? active ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.12)'
    : active
      ? (accent ? 'rgba(139,92,246,0.2)' : 'rgba(139,92,246,0.15)')
      : 'transparent';

  const border = danger
    ? active ? 'rgba(239,68,68,0.35)' : 'rgba(239,68,68,0.2)'
    : active
      ? (accent ? 'rgba(139,92,246,0.45)' : 'rgba(139,92,246,0.35)')
      : 'rgba(255,255,255,0.06)';

  const textColor = danger
    ? '#f87171'
    : active
      ? (accent ? '#c4b5fd' : '#a78bfa')
      : '#9ba8bb';

  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        gap: '3px',
        width: '52px', height: '52px',
        background: bg,
        border: `1px solid ${border}`,
        borderRadius: '10px',
        color: textColor,
        cursor: 'pointer',
        transition: 'all 0.15s',
        flexShrink: 0,
        padding: 0,
      }}
      onMouseEnter={e => {
        if (!active && !danger) e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
      }}
      onMouseLeave={e => {
        if (!active && !danger) e.currentTarget.style.background = bg;
      }}
    >
      {children}
      <span style={{ fontSize: '9px', fontWeight: 500, letterSpacing: '0.01em', lineHeight: 1, color: 'inherit', opacity: 0.85 }}>
        {label}
      </span>
    </button>
  );
}
