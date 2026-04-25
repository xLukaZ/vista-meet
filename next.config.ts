import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Allow Matterport SDK (cross-origin iframe) to fetch GLB files from our server.
        // Cross-Origin-Resource-Policy: cross-origin is required alongside CORS so that
        // the Matterport iframe (same origin but different browse context) can load the GLBs.
        source: '/avatars/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin',   value: '*' },
          { key: 'Access-Control-Allow-Methods',  value: 'GET, HEAD' },
          { key: 'Cross-Origin-Resource-Policy',  value: 'cross-origin' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // Matterport SDK (static.matterport.com) dynamically imports modules
              // from other *.matterport.com subdomains — all must be allowed.
              // blob: is required because the self-hosted Bundle spawns web
              // workers that load their sub-modules via importScripts('blob:...'),
              // which CSP evaluates against script-src (not worker-src).
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' blob: https://*.matterport.com",
              "frame-src 'self' https://my.matterport.com",
              // Matterport API + asset CDN + analytics; Ably (*.ably.io primary,
              // *.ably.net WebSocket fallback, *.ably-realtime.com secondary);
              // LiveKit signal + TURN.
              // blob: required because three.js GLTFLoader extracts embedded
              // GLB textures into Blob URLs and then fetches them via Fetch API,
              // which is evaluated against connect-src (not img-src).
              // models.readyplayer.me required because GLTFLoader fetches GLB files via XHR/fetch,
              // which is governed by connect-src (not media-src).
              "connect-src 'self' blob: https://*.matterport.com wss://*.matterport.com wss://*.livekit.cloud https://*.livekit.cloud https://*.ably.io wss://*.ably.io https://*.ably.net wss://*.ably.net https://*.ably-realtime.com wss://*.ably-realtime.com https://models.readyplayer.me",
              // Matterport loads 3D assets (textures, meshes) from its CDN
              "media-src 'self' blob: https://*.matterport.com https://models.readyplayer.me",
              "img-src 'self' data: blob: https://*.matterport.com https://*.readyplayer.me",
              "font-src 'self' https://fonts.gstatic.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              // Matterport uses web workers for mesh processing
              "worker-src blob: https://*.matterport.com",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
