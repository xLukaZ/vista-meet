# CLAUDE.md — Vista Meet: vollständige Projektdokumentation

Diese Datei erklärt das gesamte Projekt so, dass eine KI oder ein neuer Entwickler sofort
produktiv arbeiten kann. Sie beschreibt Architektur, alle Feature-Module, bekannte Fallstricke
und technische Entscheidungen.

---

## 1. Was ist Vista Meet?

Vista Meet ist eine Plattform für virtuelle Immobilien-Besichtigungen. Ein **Host** (Makler)
öffnet einen Raum mit einem Matterport-3D-Rundgang. **Gäste** treten bei und sehen denselben
Rundgang. Alle sehen sich gegenseitig als **3D-Avatare** im Raum. Gleichzeitig läuft eine
Live-Videokonferenz (Kamera/Mikro). Der Host kann alle Teilnehmer zu sich holen, einen
Folge-Modus aktivieren (alle folgen der Host-Kamera automatisch), Pins im Raum setzen und
den Chat nutzen.

**Tech-Stack:**
- **Next.js 16** (App Router, React 19)
- **Matterport SDK** (selbst-gehostet unter `/public/sdk-bundle/`) — 3D-Viewer
- **LiveKit** — Video/Audio-Konferenz (WebRTC)
- **Ably** — Echtzeit-Datensync (Presence, Chat, Admin-Events, Pins)
- **Three.js** (via Matterport SDK intern) — Avatar-Rendering als GLB-Modelle

---

## 2. Projektstruktur

```
src/
├── app/                          # Next.js App Router
│   ├── page.tsx                  # Startseite: Rolle wählen, Raum erstellen
│   ├── join/[roomId]/page.tsx    # Gast-Beitrittsseite
│   ├── room/[roomId]/page.tsx    # Hauptraum (orchestriert alle Features)
│   ├── layout.tsx                # Root-Layout mit Fonts + Ably-Fehler-Script
│   └── api/
│       ├── livekit-token/        # Generiert LiveKit JWT-Token
│       ├── ably-token/           # Generiert Ably-Token (server-only)
│       └── avatars/              # Listet verfügbare GLB-Avatare aus /public/avatars/
│
├── features/                     # Domain-Module (Hook + UI je Feature)
│   ├── avatar/                   # 3D-Avatar-Engine + Gaze-Ray + Laser-Pointer
│   ├── tour/                     # Matterport iframe + SDK-Hook
│   ├── meeting/                  # LiveKit Video, Teilnehmer-UI, Timer
│   ├── realtime/                 # Ably Presence-Sync + Chat-UI
│   ├── pins/                     # Kollaborative Pins (Mattertags)
│   ├── admin/                    # Host-Controls + Einstellungen
│   └── audio/                    # Räumliches Audio
│
├── ui/                           # Reine UI-Komponenten (kein Domain-Logic)
│   ├── MeetingBar.tsx            # Untere Steuerleiste
│   └── AvatarSelector.tsx        # Avatar-Auswahl-Grid
│
├── lib/
│   └── utils.ts                  # generateRoomId(), throttle()
│
└── types/
    └── index.ts                  # Alle TypeScript-Interfaces
```

**Regel:** Jede Änderung an einem Feature passiert nur in dessen Ordner unter `features/`.
Die `app/room/[roomId]/page.tsx` ist der Orchestrator — sie verdrahtet alle Features,
enthält aber selbst keine Feature-Logik.

---

## 3. Session & Sicherheit

Sensible Daten (userId, isAdmin, avatarUrl) stehen **nie in der URL**. Sie werden beim
Betreten des Raums in `sessionStorage` gespeichert:

```
sessionStorage.setItem('meet:session:{roomId}', JSON.stringify({
  userId, name, isAdmin, avatarUrl
}))
```

Im Raum liest `page.tsx` diese Daten in einem `useEffect` (nicht im lazy-initializer von
`useState`!) — das ist wichtig, damit SSR und Client denselben initialen State haben und
keine Hydration-Fehler entstehen.

**Hydration-Falle:** Wer sessionStorage im `useState`-Initializer liest, bekommt auf dem
Server `null` und auf dem Client den echten Wert → React-Hydration-Mismatch. Immer
`useEffect` verwenden.

---

## 4. Feature: Matterport Tour (`features/tour/`)

### MatterportViewer.tsx
Rendert das Matterport-SDK als `<iframe>` mit der self-hosted Bundle-URL:
`/sdk-bundle/showcase.html?m={modelId}&applicationKey={key}&...`

**Wichtige URL-Parameter:**
- `&play=1` — Autostart ohne Splash
- `&qs=1` — Quick-Start
- `&title=0&help=0&brand=0` — UI-Elemente ausblenden
- `&mls=2` — minimale Mattertag-Liste
- `&ss=0` — Suche/Magnifier deaktivieren
- `&hr=0` NICHT verwenden — das versteckt die gesamte Navigationsleiste inkl. Dollhouse/Stockwerk

**CSS-Injection:** Da das SDK self-hosted ist (same-origin), kann man nach dem Load-Event
direkt in das iframe-Dokument schreiben:
```ts
const doc = iframe.contentDocument;
const style = doc.createElement('style');
style.textContent = SHOWCASE_OVERRIDES;
doc.head.appendChild(style);
```
Das wird 300ms nach dem Load-Event gemacht, damit Matterports React-Tree fertig gerendert hat.

### useMatterportSDK.ts
Initialisiert das Matterport SDK aus dem iframe heraus. Polling alle 200ms bis
`window.MP_SDK` verfügbar ist, dann `connect()`. Hält eine `poseRef` aktuell
(kein State, kein Re-render bei Kamerabewegungen).

**teleportTo(pose):** Unterscheidet ob Ziel-Sweep == aktueller Sweep:
- Gleicher Sweep → `Camera.setRotation()` (kein Fly-Animation-Neustart, kein Jitter)
- Anderer Sweep → `Sweep.moveTo(targetSweep, { transition: 'transition.fly' })`

---

## 5. Feature: Avatar-Engine (`features/avatar/`)

### useAvatarEngine.ts — das Herzstück, viele Fallstricke

**Grundprinzip:** Für jeden Remote-Teilnehmer wird ein GLB-Modell in die Matterport-Szene
geladen. Matterport stellt `sdk.Scene.createObjects()` + `node.addComponent('mp.gltfLoader')`
bereit.

**KRITISCH — Loader-Kontext:**
Der Loader muss `mp.gltfLoader` (Matterport-intern) sein, NICHT `app.gltfLoader` oder
ein eigener Three.js-Loader. Grund: `mp.gltfLoader` läuft im iframe-Kontext des SDKs und
nutzt dieselbe Three.js-Instanz wie der Renderer. Ein eigener Loader würde im Haupt-Seiten-
Kontext laufen — die resultierenden TypedArray-Instanzen sind dann in einem anderen JS-Realm
und schlagen beim `instanceof`-Check in `WebGLAttributes` fehl.

**KRITISCH — GLB-Format:**
Die GLB-Dateien müssen mit `scripts/fix-avatar.mjs` vorverarbeitet werden:
- Draco-Kompression entfernen (Matterport-Bundle hat keinen Draco-Decoder der dafür zugänglich ist)
- WebP-Texturen in PNG konvertieren
- Morph-Targets entfernen (verursachen Abstürze)
- Bounding-Box-Zentrierung: Avatar-Mesh muss **exakt** um den Ursprung zentriert sein —
  sonst rotiert der Avatar um einen Offset-Punkt statt um seine eigene Achse

**URLs müssen absolut sein:**
`mp.gltfLoader` läuft im iframe, relative URLs werden gegen Matterports Origin aufgelöst.
Daher immer `window.location.origin + '/avatars/...'` verwenden (siehe `toAbsoluteUrl()`).

**Avatar-Skalierung:**
- Avatar-1.glb wurde mit `scripts/fix-avatar.mjs` auf exakt dieselbe Höhe wie Avatar-2
  skaliert (0.386m Augenhöhe). Wenn neue Avatare hinzukommen, immer die Bounding-Box prüfen.

**Raycasting deaktivieren:**
Nach dem Laden (1500ms Timeout, damit `mp.gltfLoader` fertig ist) werden alle Mesh-Kinder
des Nodes traversiert und `child.raycast = () => {}` gesetzt. Das verhindert, dass Avatar-
Meshes Matterport-Navigationsklicks blockieren. Ohne das kann man durch Avatare nicht mehr
auf Sweep-Points klicken.

```ts
setTimeout(() => {
  const root = node.obj3D ?? node;
  root.traverse((child) => {
    if (child.isMesh || child.isSkinnedMesh) child.raycast = () => {};
  });
}, 1500);
```

**Animation Loop (20 fps):**
Avatare werden mit 20fps interpoliert (nicht 60fps) — höhere Frequenz durch den
cross-origin-ähnlichen postMessage-Kanal würde den Channel überlasten. Die Interpolation
ist ein Lerp mit Faktor 0.25.

**Rotation:**
RPM-Avatare schauen in +Z-Richtung, Matterport-Kamera schaut in -Z → `initialY += Math.PI`
damit der Avatar dem Viewer zugewandt ist.

**Beleuchtung:**
GLB-Modelle erhalten keine IBL-Beleuchtung des Scans automatisch. Daher werden beim
SDK-Start ein `mp.ambientLight` (Intensität 3) und ein `mp.directionalLight` (Intensität 2.5)
hinzugefügt.

### laser-engine.ts
Rendert temporäre Laser-Pointer-Strahlen (3s TTL) als GLB-Linie in der Szene.
Wird von `useAdminControls` verwendet wenn der Host auf einen Punkt zeigt.

### Gaze Ray (Blicklinie)
Jeder Avatar bekommt einen Gaze Ray — einen dünnen Strahl der anzeigt, wohin der
Teilnehmer schaut. Technisch: separates `mp.gltfLoader`-Objekt mit `gaze-ray.glb`.

**Quaternion für Blickrichtung (Yaw + Pitch):**
```
q_yaw   = (0, sin(ry/2), 0, cos(ry/2))
q_pitch = (sin(rx/2), 0, 0, cos(rx/2))
q       = q_yaw * q_pitch
        = (cy·sx,  sy·cx,  −sy·sx,  cy·cx)
```
Das ergibt die korrekte 3D-Blickrichtung inkl. Auf/Ab-Schauen.

**gaze-ray.glb erstellen:**
Das GLB wird von `scripts/create-gaze-ray.mjs` generiert. Wichtig: GLTF `mode: 3`
(LINE_STRIP) verwenden — das gibt eine echte 1px WebGL-Linie. mode=4 (LINES) ergibt
zwei separate Punkte ohne sichtbare Verbindung.

---

## 6. Feature: Meeting / Video (`features/meeting/`)

### useLiveKit.ts
Verbindet sich mit LiveKit Cloud. Holt zuerst ein JWT-Token vom eigenen API-Endpunkt
(`/api/livekit-token`), dann `room.connect()`.

**Kamera + Mikro aktivieren mit Retry:**
`enableCameraAndMicrophone()` kann direkt nach `connect()` mit "engine not connected"
fehlschlagen (ICE-Handshake noch nicht abgeschlossen). Daher 3 Versuche mit 600ms Wartezeit.

**Mute-Delay-Problem gelöst:**
Der `TrackMuted`-Event feuert BEVOR `isMicrophoneEnabled` aktualisiert wird. Wer den
Property-Getter liest, bekommt kurz den falschen Wert → verzögerte UI-Reaktion.
Lösung: Aus dem Event-Argument (`pub.kind`) lesen, nicht aus der Property:
```ts
lkRoom.localParticipant.on(ParticipantEvent.TrackMuted, (pub) => {
  if (pub?.kind === Track.Kind.Audio) setIsMuted(true);
  if (pub?.kind === Track.Kind.Video && pub?.source === Track.Source.Camera) setIsCamOff(true);
});
```

**Optimistic Updates:**
Beim Klick auf Mute wird der State sofort geflippt (fühlt sich instant an), dann
`setMicrophoneEnabled()` aufgerufen. Falls das fehlschlägt, wird reconciliert.

### VideoPanel.tsx / ParticipantTile.tsx
VideoPanel rendert lokale + remote Kacheln in verschiedenen Layout-Modi.
ParticipantTile abonniert LiveKit Track-Events direkt (kein State-Lifting nötig).

---

## 7. Feature: Realtime Sync (`features/realtime/`)

### usePresenceSync.ts
**Einziger Ably-Client** für den gesamten Raum. Nutzt einen einzigen Channel
`room:{roomId}` für alle Nachrichten-Typen:

| Ably-Event | Payload | Verwendung |
|------------|---------|------------|
| `presence.update` | `{ userName, avatarUrl, isAdmin, pose, isMuted, isCamOff }` | Kamera-Pose + Status |
| `message: chat` | `ChatMessage` | Chat-Nachrichten |
| `message: admin` | `AdminEvent` | Host-Commands |
| `message: reaction` | `Reaction` | Emoji-Reaktionen |
| `message: pin:add` | `RoomPin` | Pin hinzufügen |
| `message: pin:remove` | `{ pinId }` | Pin entfernen |

**Performance:** Kamera-Poses werden über `presence.update` gesendet, gedrosselt auf
100ms. Die Pose-Updates triggern keinen React-State (nur Refs) — dadurch kein unnötiges
Re-rendering bei jeder Kamerabewegung.

**Fingerprint-Optimierung:** Für Teilnehmer-Metadaten (Name, Avatar, isAdmin) wird ein
Fingerprint gespeichert. Nur wenn sich der Fingerprint ändert, wird der Avatar-Engine
ein Update geschickt — verhindert unnötige addAvatar-Calls.

**Stale-Closure-Muster:** Alle Callbacks werden in einem `cbRef` gespeichert und bei
jedem Render aktualisiert. Die Ably-Subscriptions (einmalig erstellt) rufen immer
`cbRef.current.onXxx()` auf — so bekommen sie immer den aktuellen Callback ohne
Re-Subscribe.

**"Connection closed"-Errors:**
Ably wirft `Connection closed` Rejections wenn cleanup vor async-Operationen läuft.
Diese sind harmlos. Werden unterdrückt durch:
1. `unhandledrejection`-Listener in `layout.tsx` (capture phase, vor Next.js overlay)
2. `.catch(() => {})` auf alle Ably-async-Calls

---

## 8. Feature: Pins (`features/pins/`)

### usePins.ts
Pins werden als Matterport **Mattertags** (`sdk.Mattertag.add()` oder `sdk.Tag.add()`)
in die Szene eingefügt.

**Oberflächen-Normale für stemVector:**
Das `stemVector` (Richtung des Pin-Stifts) muss senkrecht zur Oberfläche zeigen.
`sdk.Pointer.intersection` liefert neben `position` auch `normal`.
```ts
const stem = { x: n.x * STEM_HEIGHT, y: n.y * STEM_HEIGHT, z: n.z * STEM_HEIGHT };
```
Auf dem Boden (normal = {0,1,0}) zeigt der Stift nach oben.
An der Wand (normal = {0,0,1}) zeigt der Stift horizontal aus der Wand heraus.

**Pin-Placement Flow:**
1. User gibt Label ein, klickt `+`
2. `page.tsx` registriert `{ once: true }` click-Listener auf `iframe.contentDocument`
3. PinPanel zeigt Hinweis "Klicke im Rundgang auf die gewünschte Stelle"
4. Nächster Klick im iframe → Listener feuert, liest aktuelle Intersection-Position + Normal
5. Pin wird über Ably publiziert → Ably echot zurück → alle sehen den Pin

**Warum kein "Hier setzen"-Button:**
Ein Button-Klick würde die Maus aus dem Matterport-Viewer wegbewegen und dabei die
`Pointer.intersection`-Position ändern — der Pin würde an der falschen Stelle landen.
Deshalb wird der nächste Klick direkt im iframe abgefangen.

---

## 9. Feature: Admin-Controls (`features/admin/`)

### useAdminControls.ts

**Gather All:** Sendet `admin`-Event `{ type: 'goto', pose: currentPose }` an alle.
Alle Clients teleportieren sich zu dieser Pose.

**Follow-Modus:**
- Host sendet alle 300ms seine aktuelle Pose als `admin`-Event `{ type: 'follow', pose }`
- Alle Nicht-Admins rufen `teleportTo(pose)` auf
- Bei `follow:start` werden **alle Avatare aus der Szene entfernt** (GPU-Memory frei)
  und erst bei `follow:stop` wieder gespawnt
- Während Follow-Modus blockiert `isFollowActiveRef` alle `addAvatar`-Calls (verhindert
  Re-spawn durch eintreffende Presence-Updates)

**Smooth Follow ohne Jitter:**
`teleportTo()` unterscheidet Sweep-Wechsel von reiner Rotationsänderung:
- Gleiches Sweep → `Camera.setRotation()` (sofort, kein Animation-Neustart)
- Anderes Sweep → `Sweep.moveTo()` mit Fly-Transition

Das verhindert, dass der 300ms-Interval die laufende Fly-Animation ständig neu startet
(das war das "Jitter"-Problem).

---

## 10. Feature: Audio (`features/audio/`)

### useSpatialAudio.ts
Distanzbasierte Lautstärke-Dämpfung. Liest Positionen aus `remotePosesRef` und setzt
`audioTrack.setVolume()` auf LiveKit-Tracks.

- Volle Lautstärke ≤ 1.5m
- Linearer Abfall bis 0 bei 14m
- Ist standardmäßig deaktiviert, kann in den Einstellungen aktiviert werden

---

## 11. Bekannte Fallstricke & Lösungen

### DataChannel-Console-Noise
LiveKit loggt "Unknown DataChannel error on lossy/reliable {}" — harmloser interner
Warning bei leeren Frames. Wird am Modul-Anfang von `useLiveKit.ts` durch einen
`console.warn`/`console.error`-Patch unterdrückt:
```ts
const orig = console[method].bind(console);
console[method] = (...args) => {
  if (typeof args[0] === 'string' && args[0].startsWith('Unknown DataChannel error')) return;
  orig(...args);
};
```

### Hydration-Mismatch (isAdmin)
`isAdmin` kommt aus `sessionStorage` → nur client-seitig verfügbar → SSR rendert
`isAdmin=false`, Client rendert `isAdmin=true` → unterschiedliche Button-Struktur →
React-Hydration-Fehler.
**Lösung:** sessionStorage immer in `useEffect` lesen (nie in `useState`-Initializer).

### Script-Tag-Warning in layout.tsx
Raw `<script>` Tags in React-Komponenten triggern einen Warning. Stattdessen
`<Script strategy="beforeInteractive">` aus `next/script` verwenden (außerhalb von `<head>`).

### Avatar-Positions-Offset
Wenn ein GLB-Modell nicht um den Ursprung zentriert ist, rotiert der Avatar um einen
Offset. `fix-avatar.mjs` berechnet die 3D-Bounding-Box und verschiebt alle Vertices
um den Mittelpunkt. Muss bei neuen Avatar-Modellen immer ausgeführt werden.

### Follow-Modus Avatare erscheinen wieder
`onParticipantUpdate` wurde bei jedem eingehenden Presence-Update aufgerufen und rief
`addAvatar()` auf — auch während Follow-Modus. Gelöst durch `isFollowActiveRef`:
```ts
if (!settingsRef.current.avatarsEnabled || isFollowActiveRef.current) return;
```

### Mute-Toggle-Verzögerung
Beim Muten: `TrackMuted` Event feuert → Handler liest `isMicrophoneEnabled` → Property
ist noch nicht aktualisiert → UI zeigt kurz falschen Zustand. Gelöst durch Lesen aus
dem Event-Argument statt der Property.

---

## 12. Umgebungsvariablen

Alle Keys in `.env.local` (lokal) oder `.env.production` (Prod). Niemals committen.

```
NEXT_PUBLIC_MATTERPORT_KEY=...   # Öffentlich — Matterport SDK Key
LIVEKIT_URL=wss://...            # Server-only
LIVEKIT_API_KEY=...              # Server-only
LIVEKIT_API_SECRET=...           # Server-only
NEXT_PUBLIC_LIVEKIT_URL=wss://.. # Öffentlich — WebSocket URL für Clients
ABLY_API_KEY=...                 # Server-only (kein NEXT_PUBLIC_!)
```

**Wichtig:** `ABLY_API_KEY` darf niemals `NEXT_PUBLIC_` haben — der Key würde
im Client-Bundle landen und erlaubt unbegrenzte API-Nutzung.

---

## 13. Lokales Setup (Mac)

```bash
git clone https://github.com/xLukaZ/vista-meet.git
cd vista-meet
cp .env.example .env.local
# .env.local mit echten Keys befüllen
npm install
npm run dev
# → http://localhost:3000
```

**Node.js Version:** 18+ erforderlich (Next.js 16-Anforderung).

---

## 14. Avatare hinzufügen

1. GLB-Datei in `public/avatars/` ablegen (z.B. `Avatar-3.glb`)
2. Preprocessing ausführen:
   ```bash
   node scripts/fix-avatar.mjs public/avatars/Avatar-3.glb
   ```
3. Thumbnail (PNG, gleicher Name) in `public/avatars/Avatar-3.png` ablegen
4. `/api/avatars` listet alle GLBs automatisch auf — kein Code-Change nötig

**Anforderungen ans GLB:**
- Kein Draco (wird entfernt durch fix-avatar.mjs)
- Kein WebP (wird zu PNG konvertiert)
- Keine Morph-Targets
- Avatar muss in +Z-Richtung schauen (RPM-Standard)
- Höhe sollte ~0.39m betragen (Augenhöhe in Matterport-Units = Meter)

---

## 15. Gaze Ray GLB regenerieren

```bash
node scripts/create-gaze-ray.mjs
# → public/avatars/gaze-ray.glb
```

Wichtig: GLTF mode=3 (LINE_STRIP) — ohne das erscheint keine sichtbare Linie.

---

## 16. Attributionen

Basiert auf und adaptiert von:
- **meet-in-matter-public** by SuperViz — MIT License
- **@superviz/matterport-plugin** by SuperViz — BSD-2-Clause License

Avatar-Engine (`features/avatar/`) und Laser-Pointer (`features/avatar/laser-engine.ts`)
sind aus dem BSD-2-Clause lizenzierten Code adaptiert.
