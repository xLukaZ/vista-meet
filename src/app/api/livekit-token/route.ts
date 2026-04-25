import { NextRequest, NextResponse } from 'next/server';
import { AccessToken } from 'livekit-server-sdk';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const roomId   = searchParams.get('roomId');
  const userId   = searchParams.get('userId');
  const userName = searchParams.get('userName') ?? 'Anonym';
  const isAdmin  = searchParams.get('isAdmin') === 'true';

  if (!roomId || !userId) {
    return NextResponse.json(
      { error: 'roomId und userId sind erforderlich' },
      { status: 400 }
    );
  }

  if (!process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) {
    return NextResponse.json(
      { error: 'LiveKit nicht konfiguriert' },
      { status: 500 }
    );
  }

  const token = new AccessToken(
    process.env.LIVEKIT_API_KEY,
    process.env.LIVEKIT_API_SECRET,
    {
      identity: userId,
      name: userName,
      ttl: '4h',
    }
  );

  token.addGrant({
    roomJoin:       true,
    room:           roomId,
    canPublish:     true,
    canSubscribe:   true,
    canPublishData: true,
    roomAdmin:      isAdmin,
    roomCreate:     isAdmin,
  });

  return NextResponse.json({
    token: await token.toJwt(),
    serverUrl: process.env.LIVEKIT_URL,
  });
}
