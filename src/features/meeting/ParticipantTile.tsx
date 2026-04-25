'use client';
import { useEffect, useRef, useState } from 'react';
import { Participant, Track, ParticipantEvent, ConnectionQuality } from 'livekit-client';
import type { Reaction } from '@/types';

interface Props {
  participant: Participant;
  isLocal: boolean;
  isAdmin?: boolean;
  reactions?: Reaction[];
  isMuted?: boolean;
  isCamOff?: boolean;
  fillHeight?: boolean;
  onBringHere?: () => void;
  onGoTo?: () => void;
  onClick?: () => void;
}

function qualityColor(q: ConnectionQuality): string {
  if (q === ConnectionQuality.Excellent || q === ConnectionQuality.Good) return '#22c55e';
  if (q === ConnectionQuality.Poor) return '#f59e0b';
  if (q === ConnectionQuality.Lost) return '#ef4444';
  return '#4b5563';
}

function qualityBars(q: ConnectionQuality): number {
  if (q === ConnectionQuality.Excellent) return 3;
  if (q === ConnectionQuality.Good) return 2;
  if (q === ConnectionQuality.Poor) return 1;
  return 0;
}

export function ParticipantTile({
  participant, isLocal, isAdmin, reactions = [],
  isMuted: isMutedProp, isCamOff: isCamOffProp,
  fillHeight = false,
  onBringHere, onGoTo, onClick,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hovered,    setHovered]    = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(participant.isSpeaking);
  const [quality,    setQuality]    = useState<ConnectionQuality>(
    participant.connectionQuality ?? ConnectionQuality.Unknown
  );
  // Derived mute/cam state from LiveKit participant events (for remote participants)
  const [derivedMuted,  setDerivedMuted]  = useState(!participant.isMicrophoneEnabled);
  const [derivedCamOff, setDerivedCamOff] = useState(!participant.isCameraEnabled);

  // For local participant, use explicit prop; for remote, use derived state
  const showMuted  = isMutedProp  !== undefined ? isMutedProp  : derivedMuted;
  const showCamOff = isCamOffProp !== undefined ? isCamOffProp : derivedCamOff;

  // Attach video track on mount and when it arrives asynchronously
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    function attachCamera() {
      const pub = participant.getTrackPublication(Track.Source.Camera);
      if (pub?.track && videoEl) pub.track.attach(videoEl);
    }

    attachCamera();

    const onTrackSubscribed = (_track: any, pub: any) => {
      if (pub.source === Track.Source.Camera) attachCamera();
    };
    const onLocalPublished = (pub: any) => {
      if (pub.source === Track.Source.Camera) attachCamera();
    };

    participant.on(ParticipantEvent.TrackSubscribed, onTrackSubscribed);
    participant.on(ParticipantEvent.LocalTrackPublished, onLocalPublished);

    return () => {
      participant.off(ParticipantEvent.TrackSubscribed, onTrackSubscribed);
      participant.off(ParticipantEvent.LocalTrackPublished, onLocalPublished);
      const pub = participant.getTrackPublication(Track.Source.Camera);
      if (pub?.track && videoEl) pub.track.detach(videoEl);
    };
  }, [participant]);

  // Speaking + quality events
  useEffect(() => {
    const onSpeaking = (speaking: boolean) => setIsSpeaking(speaking);
    const onQuality  = (q: ConnectionQuality) => setQuality(q);
    participant.on(ParticipantEvent.IsSpeakingChanged, onSpeaking);
    participant.on(ParticipantEvent.ConnectionQualityChanged, onQuality);
    return () => {
      participant.off(ParticipantEvent.IsSpeakingChanged, onSpeaking);
      participant.off(ParticipantEvent.ConnectionQualityChanged, onQuality);
    };
  }, [participant]);

  // Mute/cam status from LiveKit events (used for remote participants)
  useEffect(() => {
    const refreshStatus = () => {
      setDerivedMuted(!participant.isMicrophoneEnabled);
      setDerivedCamOff(!participant.isCameraEnabled);
    };
    participant.on(ParticipantEvent.TrackMuted,       refreshStatus);
    participant.on(ParticipantEvent.TrackUnmuted,     refreshStatus);
    participant.on(ParticipantEvent.TrackPublished,   refreshStatus);
    participant.on(ParticipantEvent.TrackUnpublished, refreshStatus);
    return () => {
      participant.off(ParticipantEvent.TrackMuted,       refreshStatus);
      participant.off(ParticipantEvent.TrackUnmuted,     refreshStatus);
      participant.off(ParticipantEvent.TrackPublished,   refreshStatus);
      participant.off(ParticipantEvent.TrackUnpublished, refreshStatus);
    };
  }, [participant]);

  const name     = participant.name ?? participant.identity;
  const initials = name.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2);
  const bars     = qualityBars(quality);
  const color    = qualityColor(quality);
  const hue      = name.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360;

  const now = Date.now();
  const activeReactions = reactions.filter(
    r => r.userId === participant.identity && now - r.timestamp < 3000
  );

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onClick}
      style={{
        position: 'relative',
        width: '100%',
        ...(fillHeight ? { height: '100%' } : { aspectRatio: '16/9' }),
        borderRadius: '8px',
        overflow: 'hidden',
        background: `hsl(${hue}, 30%, 18%)`,
        border: `1px solid ${isSpeaking && !showMuted ? 'rgba(139,92,246,0.7)' : 'rgba(255,255,255,0.07)'}`,
        boxShadow: isSpeaking && !showMuted ? '0 0 0 2px rgba(139,92,246,0.4)' : 'none',
        cursor: onClick ? 'pointer' : 'default',
        flexShrink: 0,
        transition: 'border-color 0.15s, box-shadow 0.15s',
      }}
    >
      {/* Initials — visible when cam is off */}
      <div style={{
        position: 'absolute', inset: 0,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        gap: '4px',
        zIndex: 0,
        pointerEvents: 'none',
      }}>
        <span style={{ fontSize: '22px', fontWeight: 700, color: '#dde3ec', letterSpacing: '0.05em' }}>
          {initials}
        </span>
        {showCamOff && (
          <div style={{ color: '#4b5563', marginTop: '2px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="2" y1="2" x2="22" y2="22"/>
              <path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L23 7v10"/>
              <path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2l10 10z"/>
            </svg>
          </div>
        )}
      </div>

      {/* Video — hidden when camera is off */}
      <video
        ref={videoRef}
        autoPlay muted={isLocal} playsInline
        style={{
          position: 'absolute', inset: 0,
          width: '100%', height: '100%',
          objectFit: 'cover',
          zIndex: 1,
          display: showCamOff ? 'none' : 'block',
        }}
      />

      {/* Bottom gradient + name + quality bars */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        background: 'linear-gradient(transparent, rgba(0,0,0,0.72))',
        padding: '16px 7px 5px',
        zIndex: 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: '11px', color: '#e2e8f0', fontWeight: 500, lineHeight: 1 }}>
          {name}{isLocal && ' (Du)'}
        </span>
        <div style={{ display: 'flex', gap: '2px', alignItems: 'flex-end' }}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{
              width: '3px',
              height: `${4 + i * 3}px`,
              borderRadius: '1px',
              background: i <= bars ? color : 'rgba(255,255,255,0.2)',
            }} />
          ))}
        </div>
      </div>

      {/* Muted microphone badge — top-left */}
      {showMuted && (
        <div style={{
          position: 'absolute', top: '5px', left: '5px',
          background: 'rgba(239,68,68,0.88)',
          borderRadius: '50%',
          width: '20px', height: '20px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 3,
        }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="2" y1="2" x2="22" y2="22"/>
            <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/>
            <path d="M5 10v2a7 7 0 0 0 12 5"/>
            <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/>
            <path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>
            <line x1="12" y1="19" x2="12" y2="22"/>
            <line x1="9" y1="22" x2="15" y2="22"/>
          </svg>
        </div>
      )}

      {/* Hover: admin action buttons — top-right */}
      {hovered && isAdmin && !isLocal && (onBringHere || onGoTo) && (
        <div style={{
          position: 'absolute', top: '6px', right: '6px',
          display: 'flex', gap: '4px',
          zIndex: 3,
        }}>
          {onBringHere && (
            <button
              onClick={e => { e.stopPropagation(); onBringHere(); }}
              title="Zu mir bringen"
              style={actionBtnStyle}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
            </button>
          )}
          {onGoTo && (
            <button
              onClick={e => { e.stopPropagation(); onGoTo(); }}
              title="Zu Person springen"
              style={actionBtnStyle}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          )}
        </div>
      )}

      {/* Floating reactions */}
      {activeReactions.map(r => (
        <div key={r.id} style={{
          position: 'absolute', top: '20%', left: '50%',
          transform: 'translateX(-50%)',
          fontSize: '26px',
          zIndex: 4,
          pointerEvents: 'none',
          animation: 'reactionFloat 3s ease-out forwards',
        }}>
          {r.emoji}
        </div>
      ))}
    </div>
  );
}

const actionBtnStyle: React.CSSProperties = {
  background: 'rgba(0,0,0,0.6)',
  border: '1px solid rgba(255,255,255,0.15)',
  borderRadius: '5px',
  padding: '3px 6px',
  color: '#e2e8f0',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
