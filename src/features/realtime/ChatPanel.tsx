'use client';
import { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '@/types';

interface Props {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  userId: string;
}

export function ChatPanel({ messages, onSend, userId }: Props) {
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div style={{
      position: 'fixed',
      left: '16px',
      top: '16px',
      bottom: '90px',
      width: '280px',
      background: 'rgba(10, 12, 16, 0.92)',
      backdropFilter: 'blur(16px)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: '12px',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 100,
      overflow: 'hidden',
    }}>
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        fontSize: '13px',
        fontWeight: 600,
        color: '#dde3ec',
      }}>
        Chat
      </div>

      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}>
        {messages.map(msg => (
          <div key={msg.id} style={{
            alignSelf: msg.userId === userId ? 'flex-end' : 'flex-start',
            maxWidth: '80%',
          }}>
            {msg.userId !== userId && (
              <div style={{ fontSize: '10px', color: '#6b7280', marginBottom: '2px' }}>
                {msg.userName}
              </div>
            )}
            <div style={{
              background: msg.userId === userId ? 'rgba(79,142,247,0.2)' : 'rgba(255,255,255,0.07)',
              border: `1px solid ${msg.userId === userId ? 'rgba(79,142,247,0.3)' : 'rgba(255,255,255,0.1)'}`,
              borderRadius: '8px',
              padding: '6px 10px',
              fontSize: '13px',
              color: '#dde3ec',
              wordBreak: 'break-word',
            }}>
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{
        padding: '8px',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        gap: '6px',
      }}>
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="Nachricht..."
          style={{
            flex: 1,
            background: '#0e1014',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '6px',
            padding: '6px 10px',
            color: '#dde3ec',
            fontSize: '13px',
            outline: 'none',
          }}
        />
        <button
          onClick={handleSend}
          style={{
            background: '#4f8ef7',
            border: 'none',
            borderRadius: '6px',
            padding: '6px 12px',
            color: 'white',
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          ↑
        </button>
      </div>
    </div>
  );
}
