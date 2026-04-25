'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { AvatarSelector } from '@/ui/AvatarSelector';

export default function HomePage() {
  const router = useRouter();
  const [name, setName]           = useState('');
  const [modelId, setModelId]     = useState('');
  const [role, setRole]           = useState<'host' | 'guest'>('host');
  const [roomId, setRoomId]       = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const handleStart = () => {
    if (!name.trim()) return alert('Bitte Namen eingeben');
    const userId = uuidv4();
    const finalRoomId = role === 'host' ? uuidv4() : roomId.trim();
    if (role === 'guest' && !finalRoomId) return alert('Bitte Raum-ID eingeben');

    // Keep admin/userId/avatar out of the URL — URL-visible params are trivially
    // manipulated (e.g. admin=false→true). sessionStorage is tab-scoped and not
    // visible in the address bar or shareable links.
    sessionStorage.setItem(`meet:session:${finalRoomId}`, JSON.stringify({
      userId,
      name: name.trim(),
      isAdmin: role === 'host',
      avatarUrl: avatarUrl ?? null,
    }));

    router.push(`/room/${finalRoomId}?model=${encodeURIComponent(modelId.trim() || 'j4RZx7ZGM6T')}`);
  };

  return (
    <main style={{
      minHeight: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#070809',
      color: '#dde3ec',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      padding: '24px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Subtle grid */}
      <div style={{
        position: 'fixed', inset: 0, opacity: 0.025,
        backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
        pointerEvents: 'none',
      }} />
      {/* Glow blob */}
      <div style={{
        position: 'fixed', top: '-200px', left: '50%', transform: 'translateX(-50%)',
        width: '600px', height: '400px',
        background: 'radial-gradient(ellipse, rgba(79,142,247,0.08) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      <div style={{ width: '100%', maxWidth: '420px', position: 'relative' }}>
        {/* Brand */}
        <div style={{ marginBottom: '36px' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '8px',
            background: 'rgba(79,142,247,0.08)',
            border: '1px solid rgba(79,142,247,0.18)',
            borderRadius: '100px', padding: '5px 12px', marginBottom: '18px',
          }}>
            <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#4f8ef7', display: 'inline-block' }} />
            <span style={{ fontSize: '11px', color: '#4f8ef7', fontWeight: 600, letterSpacing: '0.08em' }}>BETA</span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/vista-logo.png" alt="360 Vista" style={{ width: '48px', height: '48px', borderRadius: '10px', marginBottom: '12px' }} />
          <h1 style={{ fontSize: '34px', fontWeight: 800, margin: '0 0 8px', letterSpacing: '-0.025em', lineHeight: 1.1 }}>
            Meet in Matter
          </h1>
          <p style={{ color: '#44526a', margin: 0, fontSize: '14px', lineHeight: 1.5 }}>
            Virtuelle Immobilien-Besichtigungen in 3D
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'rgba(255,255,255,0.025)',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: '20px', padding: '28px',
        }}>
          {/* Role tabs */}
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 1fr',
            background: 'rgba(0,0,0,0.35)', borderRadius: '12px',
            padding: '4px', marginBottom: '24px',
          }}>
            {(['host', 'guest'] as const).map((r) => (
              <button key={r} onClick={() => setRole(r)} style={{
                padding: '9px', border: 'none', borderRadius: '9px',
                background: role === r ? 'rgba(79,142,247,0.15)' : 'transparent',
                color: role === r ? '#6ba3f5' : '#3d4a5c',
                fontWeight: role === r ? 600 : 400, fontSize: '13px',
                cursor: 'pointer', transition: 'all 0.15s',
                outline: role === r ? '1px solid rgba(79,142,247,0.22)' : 'none',
                fontFamily: 'inherit',
              }}>
                {r === 'host' ? '⌂  Tour starten' : '→  Beitreten'}
              </button>
            ))}
          </div>

          {/* Name */}
          <Field label="Dein Name">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Max Mustermann"
              onKeyDown={e => e.key === 'Enter' && handleStart()}
              style={inputStyle}
              autoFocus
            />
          </Field>

          {role === 'host' && (
            <Field label="Matterport Model-ID" hint="Leer lassen für Demo-Tour">
              <input
                value={modelId}
                onChange={e => setModelId(e.target.value)}
                placeholder="j4RZx7ZGM6T"
                style={inputStyle}
              />
            </Field>
          )}

          {role === 'guest' && (
            <Field label="Raum-ID">
              <input
                value={roomId}
                onChange={e => setRoomId(e.target.value)}
                placeholder="Vom Host erhalten"
                onKeyDown={e => e.key === 'Enter' && handleStart()}
                style={inputStyle}
              />
            </Field>
          )}

          <AvatarSelector selectedUrl={avatarUrl} onSelect={setAvatarUrl} />

          <button
            onClick={handleStart}
            style={{
              width: '100%', padding: '13px', marginTop: '8px',
              background: 'linear-gradient(135deg, #3b7de8, #4f8ef7)',
              color: 'white', border: 'none', borderRadius: '12px',
              fontSize: '15px', fontWeight: 600, cursor: 'pointer',
              boxShadow: '0 4px 24px rgba(79,142,247,0.25)',
              transition: 'opacity 0.15s', fontFamily: 'inherit',
              letterSpacing: '0.01em',
            }}
            onMouseEnter={e => (e.currentTarget.style.opacity = '0.9')}
            onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
          >
            {role === 'host' ? 'Tour starten →' : 'Beitreten →'}
          </button>
        </div>

        <p style={{ textAlign: 'center', marginTop: '18px', fontSize: '11px', color: '#1e2530', letterSpacing: '0.03em' }}>
          Matterport · LiveKit · Ably
        </p>
      </div>
    </main>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '7px' }}>
        <label style={{ fontSize: '11px', fontWeight: 600, color: '#55657a', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
          {label}
        </label>
        {hint && <span style={{ fontSize: '11px', color: '#2e3a4a' }}>{hint}</span>}
      </div>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '11px 13px',
  background: 'rgba(0,0,0,0.3)',
  border: '1px solid rgba(255,255,255,0.07)',
  borderRadius: '10px', color: '#dde3ec', fontSize: '14px',
  outline: 'none', boxSizing: 'border-box',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
};
