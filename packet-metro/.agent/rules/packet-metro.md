# Packet Metro Project Rules

1. The source of truth for content, copy and behaviour is `reference/packet_metro_concept.html`. Read it fully before any task.
2. Stack: Vite + React 18 + TypeScript, Three.js via `@react-three/fiber` and `@react-three/drei`, `motion` (motion.dev), Lenis, Zustand, Tailwind CSS v4 with CSS variables.
3. Never modify the logic of `dij()` or `dv()` when porting; port them verbatim to TypeScript in `src/lib/routing.ts` and cover them with Vitest unit tests.
4. Design tokens: paper `#f3f5f7`, ink `#0b1320`, red `#e4002b`, blue `#0065bd`, green `#00a651`, yellow `#ffd100`, grey `#c9cfd6`. Fonts: Archivo (500/800/900) and DM Sans (400/500/700).
5. Every animation must respect `prefers-reduced-motion`. Every interactive element must be keyboard reachable with a visible focus ring (`3px solid #0065bd`, offset `3px`).
6. Include an attribution comment with source and licence at the top of any file adapted from external component patterns (React Bits, Motion Primitives, Haikei).
7. Keep components small, modular, and commented in plain language so the author can explain every line in an OOP viva.
8. After each milestone: run typecheck (`npm run typecheck`), unit tests (`npm test`), and build (`npm run build`).
