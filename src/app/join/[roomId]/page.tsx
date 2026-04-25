'use client';
import { useState } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { AvatarSelector } from '@/ui/AvatarSelector';

export default function JoinPage() {
  const router       = useRouter();
  const params       = useParams();
  const searchParams = useSearchParams();

  const roomId  = params.roomId as string;
  const modelId = searchParams.get('model') ?? 'j4RZx7ZGM6T';

  const [name,      setName]      = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const handleJoin = () => {
    if (!name.trim()) return;
    const userId = uuidv4();
    sessionStorage.setItem(`meet:session:${roomId}`, JSON.stringify({
      userId,
      name: name.trim(),
      isAdmin: false,
      avatarUrl: avatarUrl ?? null,
    }));
    router.push(`/room/${roomId}?model=${encodeURIComponent(modelId)}`);
  };

  return (
    <main style={{
      minHeight: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#070809', color: '#dde3ec',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      padding: '24px', position: 'relative', overflow: 'hidden',
    }}>
      <div style={{
        position: 'fixed', inset: 0, opacity: 0.025,
        backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)',
        backgroundSize: '48px 48px', pointerEvents: 'none',
      }} />
      <div style={{
        position: 'fixed', top: '-200px', left: '50%', transform: 'translateX(-50%)',
        width: '500px', height: '350px',
        background: 'radial-gradient(ellipse, rgba(79,142,247,0.07) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      <div style={{ width: '100%', maxWidth: '420px', position: 'relative' }}>
        {/* Brand */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/vista-logo.png" alt="360 Vista" style={{ width: '44px', height: '44px', borderRadius: '10px', marginBottom: '12px' }} />
          <h1 style={{ fontSize: '28px', fontWeight: 800, margin: '0 0 8px', letterSpacing: '-0.025em' }}>
            Meet in Matter
          </h1>
          <p style={{ color: '#44526a', margin: 0, fontSize: '14px' }}>
            Du wurdest zu einer Besichtigung eingeladen
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'rgba(255,255,255,0.025)',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: '20px', padding: '28px',
        }}>
          {/* Room badge */}
          <div style={{
            background: 'rgba(79,142,247,0.06)',
            border: '1px solid rgba(79,142,247,0.12)',
            borderRadius: '10px', padding: '10px 14px',
            marginBottom: '24px',
            display: 'flex', alignItems: 'center', gap: '10px',
          }}>
            <span style={{ fontSize: '16px' }}>🏠</span>
            <div>
              <div style={{ fontSize: '11px', color: '#44526a', marginBottom: '2px' }}>Raum-ID</div>
              <div style={{ fontSize: '13px', color: '#6ba3f5', fontFamily: 'monospace', letterSpacing: '0.05em' }}>
                {roomId.slice(0, 8)}…
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={labelStyle}>Dein Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Max Mustermann"
              onKeyDown={e => e.key === 'Enter' && handleJoin()}
              style={inputStyle}
              autoFocus
            />
          </div>

          <AvatarSelector selectedUrl={avatarUrl} onSelect={setAvatarUrl} />

          <button
            onClick={handleJoin}
            disabled={!name.trim()}
            style={{
              width: '100%', padding: '13px',
              background: name.trim() ? 'linear-gradient(135deg, #3b7de8, #4f8ef7)' : 'rgba(255,255,255,0.04)',
              color: name.trim() ? 'white' : '#2e3a4a',
              border: 'none', borderRadius: '12px',
              fontSize: '15px', fontWeight: 600,
              cursor: name.trim() ? 'pointer' : 'default',
              boxShadow: name.trim() ? '0 4px 24px rgba(79,142,247,0.25)' : 'none',
              transition: 'all 0.15s', fontFamily: 'inherit',
            }}
          >
            Besichtigung beitreten →
          </button>
        </div>
      </div>
    </main>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '11px', fontWeight: 600,
  color: '#55657a', textTransform: 'uppercase', letterSpacing: '0.07em',
  marginBottom: '7px',
};

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '11px 13px',
  background: 'rgba(0,0,0,0.3)',
  border: '1px solid rgba(255,255,255,0.07)',
  borderRadius: '10px', color: '#dde3ec', fontSize: '14px',
  outline: 'none', boxSizing: 'border-box',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
};
