'use client';
import { RefObject, useEffect } from 'react';

interface Props {
  modelId: string;
  iframeRef: RefObject<HTMLIFrameElement | null>;
  onLoad?: () => void;
}

// CSS injected into the same-origin Matterport iframe after load.
// Target only the elements we want gone; leave floor controls untouched.
const SHOWCASE_OVERRIDES = `
  /* Fullscreen button — we removed allowFullScreen from the iframe too */
  .action-button-outer:has(.icon-fullscreen2),
  .action-button-outer:has(.icon-fullscreen),
  button[class*="fullscreen"],
  button[aria-label="Vollbild anzeigen"],
  button[aria-label="Enter fullscreen"],
  button[aria-label="Show fullscreen"] { display: none !important; }

  /* Space-search / magnifier button — targeted by aria-label so it works even
     when the icon inside is stripped by &ss=0 */
  button[aria-label="Suche"],
  button[aria-label="Search"],
  .icon-magnifying-glass,
  .search-bar,
  .list-search,
  .search-button-spacer { display: none !important; }

  /* Matterport logo / powered-by strip — &brand=0 already suppresses most of
     it; CSS handles anything that leaks through */
  .matterport-logo,
  .footer-logo,
  [class*="matterport-logo"],
  #loading-powered-by { display: none !important; }
`;

export function MatterportViewer({ modelId, iframeRef, onLoad }: Props) {
  const matterportKey = process.env.NEXT_PUBLIC_MATTERPORT_KEY;

  const src = [
    `/sdk-bundle/showcase.html`,
    `?m=${modelId}`,
    `&applicationKey=${matterportKey}`,
    `&play=1`,
    `&qs=1`,          // quick-start: skip splash
    `&title=0`,       // hide model title
    `&help=0`,        // hide help button
    `&brand=0`,       // hide Matterport branding
    `&mls=2`,         // minimal mattertag list
    `&ss=0`,          // disable space-search (magnifier / room search)
                      // hr=0 removed — it was suppressing the floor-navigation bar
  ].join('');

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    function injectOverrides() {
      try {
        const doc = iframe!.contentDocument;
        if (!doc || doc.getElementById('__vista-overrides')) return;
        const style = doc.createElement('style');
        style.id = '__vista-overrides';
        style.textContent = SHOWCASE_OVERRIDES;
        doc.head.appendChild(style);
      } catch {
        // Cross-origin guard — shouldn't fire since bundle is self-hosted.
      }
    }

    function handleLoad() {
      onLoad?.();
      // Brief delay so Matterport's React tree has rendered before we inject.
      setTimeout(injectOverrides, 300);
    }

    iframe.addEventListener('load', handleLoad);
    return () => iframe.removeEventListener('load', handleLoad);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iframeRef]);

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <iframe
        ref={iframeRef}
        src={src}
        style={{
          position: 'absolute',
          top: 0, left: 0,
          width: '100%', height: '100%',
          border: 'none',
        }}
        // allowFullScreen intentionally omitted — fullscreen hides our meeting UI
        allow="xr-spatial-tracking; accelerometer; gyroscope; magnetometer; camera; microphone"
        frameBorder="0"
      />

      {/* Vista branding — bottom-right, above the iframe */}
      <div style={{
        position: 'absolute',
        bottom: '12px',
        right: '12px',
        pointerEvents: 'none',
        zIndex: 10,
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/vista-logo.png"
          alt="360 Vista"
          style={{ width: '26px', height: '26px', borderRadius: '5px', opacity: 0.85 }}
        />
        <span style={{
          fontSize: '11px',
          fontWeight: 600,
          color: 'rgba(255,255,255,0.75)',
          letterSpacing: '0.04em',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
          textShadow: '0 1px 3px rgba(0,0,0,0.6)',
        }}>
          vista
        </span>
      </div>
    </div>
  );
}
