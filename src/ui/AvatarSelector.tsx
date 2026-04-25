'use client';
import { useEffect, useState } from 'react';
import type { AvatarMeta } from '@/app/api/avatars/route';

interface Props {
  selectedUrl: string | null;
  onSelect: (url: string | null) => void;
}

export function AvatarSelector({ selectedUrl, onSelect }: Props) {
  const [avatars, setAvatars] = useState<AvatarMeta[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/avatars')
      .then(r => r.json())
      .then((data: AvatarMeta[]) => {
        setAvatars(data);
        setLoading(false);
        // Auto-select first avatar if nothing chosen yet
        if (!selectedUrl && data.length > 0) onSelect(data[0].url);
      })
      .catch(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ marginBottom: '16px' }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
        marginBottom: '10px',
      }}>
        <span style={{ fontSize: '11px', fontWeight: 600, color: '#55657a', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
          Avatar
        </span>
        {selectedUrl && (
          <span style={{ fontSize: '11px', color: '#8b5cf6' }}>
            {avatars.find(a => a.url === selectedUrl)?.name ?? 'Ausgewählt'}
          </span>
        )}
      </div>

      {loading ? (
        <div style={{ color: '#2e3a4a', fontSize: '12px', padding: '12px 0' }}>Lade Avatare…</div>
      ) : (
        <div style={{
          display: 'flex',
          gap: '8px',
          overflowX: 'auto',
          paddingBottom: '4px',
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(255,255,255,0.1) transparent',
        }}>
          {avatars.map(a => (
            <AvatarCard
              key={a.id}
              name={a.name}
              thumbnail={a.thumbnail}
              selected={selectedUrl === a.url}
              onClick={() => onSelect(a.url)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AvatarCard({
  name, thumbnail, selected, onClick,
}: {
  name: string;
  thumbnail: string | null;
  selected: boolean;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  const border = selected
    ? '1.5px solid rgba(139,92,246,0.7)'
    : hovered
      ? '1.5px solid rgba(255,255,255,0.12)'
      : '1.5px solid rgba(255,255,255,0.06)';

  const bg = selected
    ? 'rgba(139,92,246,0.12)'
    : hovered
      ? 'rgba(255,255,255,0.04)'
      : 'rgba(0,0,0,0.25)';

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flexShrink: 0,
        width: '84px',
        background: bg,
        border,
        borderRadius: '10px',
        padding: '8px 6px 7px',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        transition: 'all 0.15s',
        outline: selected ? '0' : 'none',
        boxShadow: selected ? '0 0 0 3px rgba(139,92,246,0.18)' : 'none',
        position: 'relative',
      }}
    >
      {/* Preview area */}
      <div style={{
        width: '56px', height: '56px',
        borderRadius: '8px',
        overflow: 'hidden',
        background: 'rgba(255,255,255,0.04)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        {thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbnail}
            alt={name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <PersonIcon />
        )}
      </div>

      {/* Name */}
      <span style={{
        fontSize: '10px',
        fontWeight: selected ? 600 : 400,
        color: selected ? '#c4b5fd' : '#55657a',
        textAlign: 'center',
        lineHeight: 1.3,
        wordBreak: 'break-word',
        maxWidth: '100%',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}>
        {name}
      </span>

      {/* Selected checkmark */}
      {selected && (
        <div style={{
          position: 'absolute', top: '4px', right: '4px',
          width: '14px', height: '14px',
          background: '#8b5cf6',
          borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="8" height="8" viewBox="0 0 10 10" fill="none">
            <polyline points="2,5 4,7 8,3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      )}
    </button>
  );
}

function PersonIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgba(139,92,246,0.5)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  );
}

