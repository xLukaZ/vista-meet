'use client';
import { Room, RemoteParticipant } from 'livekit-client';
import { ParticipantTile } from './ParticipantTile';

interface Props {
  room: Room;
  participants: RemoteParticipant[];
}

export function VideoOverlay({ room, participants }: Props) {
  return (
    <div style={{
      position: 'fixed',
      top: '16px',
      right: '16px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      zIndex: 100,
      maxHeight: 'calc(100vh - 120px)',
      overflowY: 'auto',
    }}>
      {/* Eigene Video-Kachel */}
      <ParticipantTile
        participant={room.localParticipant}
        isLocal={true}
      />

      {/* Remote-Teilnehmer */}
      {participants.map(p => (
        <ParticipantTile
          key={p.identity}
          participant={p}
          isLocal={false}
        />
      ))}
    </div>
  );
}
