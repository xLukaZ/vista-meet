# Meet in Matter Reborn

Virtuelle Immobilien-Besichtigungen mit Live-Video und 3D-Avataren in Matterport-Touren.

## Setup

```bash
cp .env.example .env.local
# .env.local mit echten API-Keys befüllen
npm install
npm run dev
```

## Environment Variables

Siehe `.env.example` für alle benötigten Keys:
- `NEXT_PUBLIC_MATTERPORT_KEY` — Matterport SDK Key
- `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` — LiveKit Cloud
- `NEXT_PUBLIC_LIVEKIT_URL` — LiveKit WebSocket URL (public)
- `ABLY_API_KEY` — Ably Realtime (server-only, kein NEXT_PUBLIC_!)

## Attributions

This project is based on and adapted from:

- **meet-in-matter-public** by SuperViz  
  https://github.com/SuperViz/meet-in-matter-public  
  License: MIT

- **@superviz/matterport-plugin** by SuperViz  
  https://github.com/SuperViz/superviz/tree/main/packages/matterport  
  License: BSD-2-Clause  
  Copyright (c) SuperViz. All rights reserved.

The avatar injection engine (`src/lib/avatar-engine.ts`, `src/hooks/useAvatarEngine.ts`)
and laser pointer (`src/lib/laser-engine.ts`) are adapted from the above BSD-2-Clause
licensed code. Adapted from @superviz/matterport-plugin (BSD-2-Clause).
