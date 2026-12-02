# Packet Metro – 3D Transit-Map View of the C++ Routing Simulator

React 18 + TypeScript + Three.js (`@react-three/fiber` + `@react-three/drei`) frontend implementing the **Packet Metro** OOP Course Project visualization alongside a 2D SVG accessibility/reduced-motion fallback.

## Architecture Overview

```text
+-------------------------------------------------------------------------+
| App.tsx (Lenis Smooth Scroll + ScrollProgressBar + CustomCursor)        |
+-------------------------------------------------------------------------+
  |-- Hero (#map)      -> SplitText + Live Trace/Table HUD + MetroScene 3D
  |                       (or MetroSvgFallback + AccessibleMapControls)
  |-- Marquee          -> Tilted infinite OOP & routing ticker
  |-- Race (#race)     -> Dijkstra vs Distance Vector SpotlightCards
  |                       + 3D RaceScene + real optimality verdict
  |-- Blueprint (#oop) -> 8-class UML SVG diagram + 5 OOP pillar radiogroup
  |-- Journal (#journal)-> Sent/Delivered/Failed counters + retryable table
  |-- ApiStrip         -> 5 REST endpoints with live request LED indicators
  '-- Playground (/playground) -> Isolated UI motion primitives showcase
        |
        v
  Zustand Store (src/store/useMetro.ts)
        |
        v
  ApiClient Adapter (src/api/client.ts)
   ├── MockApiClient (src/api/mock.ts -> verbatim dij/dv in src/lib/routing.ts)
   └── HttpApiClient (src/api/http.ts -> VITE_API_URL C++ backend + fallback)
```

## Setup & Scripts

```bash
npm install
npm run dev        # Start local Vite dev server
npm run typecheck  # Run strict TypeScript check (tsc --noEmit)
npm test           # Run Vitest unit & contract tests
npm run build      # Typecheck + production Vite bundle into dist/
```

### Connecting the C++ Backend
Set these environment variables (e.g. in `.env`) to point `HttpApiClient` at your C++ REST server:
```env
VITE_USE_MOCK_API=false
VITE_API_URL=http://localhost:8080
```
If the server is unreachable, `HttpApiClient` displays a toast and falls back cleanly to `MockApiClient`.

## Bundle Analysis (Production Build)
Three largest production chunks (`dist/assets/`):
1. `Text-*.js` (~922 KB / 255 KB gzip): `three` + `@react-three/drei` + `troika-three-text` + `@react-three/postprocessing` (lazy-loaded only when the 3D MetroScene mounts).
2. `index-*.js` (~332 KB / 107 KB gzip): `react`, `react-dom`, `motion` (motion.dev), `lenis`, `zustand`.
3. `MetroScene-*.js` (~80 KB / 20 KB gzip): R3F 3D scene components, station/link meshes, and train animation.
