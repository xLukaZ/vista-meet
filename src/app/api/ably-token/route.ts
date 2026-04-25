import { NextRequest, NextResponse } from 'next/server';
import Ably from 'ably';

export async function GET(req: NextRequest) {
  const clientId = req.nextUrl.searchParams.get('clientId') ?? 'anonymous';

  if (!process.env.ABLY_API_KEY) {
    return NextResponse.json({ error: 'Ably nicht konfiguriert' }, { status: 500 });
  }

  const ably = new Ably.Rest(process.env.ABLY_API_KEY);

  const tokenRequest = await ably.auth.createTokenRequest({
    clientId,
    ttl: 14400000, // 4 Stunden in ms
    capability: {
      '*': ['subscribe', 'publish', 'presence', 'history'],
    },
  });

  return NextResponse.json(tokenRequest);
}
