# Packet Routing Simulator — Packet Metro

[![C++](https://img.shields.io/badge/Core-C%2B%2B17%20OOP-00599C?style=flat-square&logo=cplusplus)](#1-oop-architecture--the-five-pillars)
[![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript-61DAFB?style=flat-square&logo=react)](#5-frontend-architecture-packet-metro)
[![Three.js](https://img.shields.io/badge/3D%20Scene-Three.js%20%2F%20R3F-000000?style=flat-square&logo=threedotjs)](#4-interactive-3d--2d-transit-map-features)
[![Algorithms](https://img.shields.io/badge/Algorithms-Dijkstra%20%26%20Bellman--Ford-e4002b?style=flat-square)](#2-routing-algorithms-dijkstra-vs-distance-vector)

**Packet Routing Simulator (Packet Metro)** is an Object-Oriented Programming (OOP) course project that models network routers, weighted links, packet forwarding, and dynamic link failures, paired with an interactive **3D Transit-Map Web Frontend** built in **React 18, TypeScript, Three.js (`@react-three/fiber`), Motion, and Lenis**.

Think of a computer network as an underground metro system: **routers are stations**, **network links are tracks with weighted travel costs**, and **packets are yellow trains** guided hop-by-hop by either **Dijkstra’s Link-State** engine or the **Distance Vector (Bellman-Ford)** engine.

---

## Table of Contents

1. [OOP Architecture & The Five Pillars](#1-oop-architecture--the-five-pillars)
2. [Routing Algorithms: Dijkstra vs Distance Vector](#2-routing-algorithms-dijkstra-vs-distance-vector)
3. [Network Topology & Sample Mesh Graph](#3-network-topology--sample-mesh-graph)
4. [Interactive 3D & 2D Transit-Map Features](#4-interactive-3d--2d-transit-map-features)
5. [Frontend Architecture (Packet Metro)](#5-frontend-architecture-packet-metro)
6. [REST API Contract & C++ Backend Swap](#6-rest-api-contract--c-backend-swap)
7. [Repository Structure](#7-repository-structure)
8. [Setup, Build & Verification](#8-setup-build--verification)

---

## 1. OOP Architecture & The Five Pillars

The simulator is structured around an **8-class Object-Oriented Blueprint** (`RoutingAlgorithm`, `DijkstraRouter`, `DistanceVectorRouter`, `PacketSimulator`, `Network`, `Packet`, `Node`, `Edge`) alongside the foundational C++ classes in [`OOPS CP/`](OOPS%20CP/).

```text
                       +--------------------------+
                       |    RoutingAlgorithm      |  (Abstract Base Class)
                       |  findShortestPath()      |
                       |  buildAllRoutingTables() |
                       +--------------------------+
                        ^            ^            ^
        (Inheritance)   |            | (Poly)     |   (Inheritance)
      +-----------------+            |            +------------------+
      |                              |                               |
+----------------+         +-------------------+         +----------------------+
| DijkstraRouter |         |  PacketSimulator  |         | DistanceVectorRouter |
| priority_queue |         | uses RoutingAlgo& |         | Bellman-Ford rounds  |
+----------------+         +-------------------+         +----------------------+
                                     |
                      (Composition)  |
                                     v
             +---------+       +-----------+
             | Network |------>|  Packet   |
             +---------+       +-----------+
              |       |
  (Comp.)     v       v     (Comp.)
        +------+     +------+
        | Node |     | Edge |
        +------+     +------+
```

### How Each OOP Pillar is Demonstrated

| OOP Pillar | Classes Involved | Concrete Implementation |
| :--- | :--- | :--- |
| **1. Encapsulation** | `Router`, `Link`, `Node`, `Edge`, `Network`, `Packet`, `PacketSimulator` | Internal state (`routerId`, `ipAddress`, `active`, `cost`, adjacency list, packet queue) is `private` and exposed only through validated getters/setters (`getRouterId()`, `activate()`, `deactivate()`, `getCost()`). |
| **2. Abstraction** | `RoutingAlgorithm` | Pure virtual interface exposing high-level operations (`findShortestPath()`, `buildAllRoutingTables()`) while hiding priority queues, relaxation loops, and distance-vector tables from callers. |
| **3. Inheritance** | `DijkstraRouter`, `DistanceVectorRouter` | Both concrete routing engines publicly inherit from `RoutingAlgorithm`, sharing a uniform contract while implementing distinct graph traversal strategies. |
| **4. Runtime Polymorphism** | `PacketSimulator`, `RoutingAlgorithm` | `PacketSimulator` holds a `RoutingAlgorithm&` reference/pointer. Flipping the **Dijkstra / Distance Vector** toggle executes the exact same call site with two completely different routing behaviors at runtime. |
| **5. Composition** | `Network`, `Node`, `Edge`, `PacketSimulator`, `Packet` | `Network` owns its `Node` and `Edge` objects (`Link` holds references to `Router*`), and `PacketSimulator` manages `Packet` lifecycles—the parts exist within the lifecycle of the whole. |

---

## 2. Routing Algorithms: Dijkstra vs Distance Vector

The frontend runs verbatim TypeScript ports of both routing engines in [`packet-metro/src/lib/routing.ts`](packet-metro/src/lib/routing.ts) so every animation step reflects genuine algorithmic execution:

### Dijkstra’s Algorithm (Link-State)
- **Complexity:** $O((V + E) \log V)$
- **Mechanism:** Maintains a global view of the active graph. On each iteration, it extracts the closest unsettled router $u$, marks it finalized, and relaxes all outgoing active edges $(u, v)$ if $d[u] + w < d[v]$.
- **Visual Trace:** Each step highlights the extracted station with an expanding ring pulse (`#e4002b`) and logs exact relaxed costs (`Extract Gateway (cost 0) → relax Core_East=2, Core_West=3`).

### Distance Vector (Distributed Bellman-Ford)
- **Complexity:** $O(V \cdot E)$
- **Mechanism:** Initializes a distance matrix $D[i][j]$ ($0$ on diagonal, $\infty$ elsewhere). In synchronous rounds, every router trades its distance vector with direct neighbors and updates next-hop entries whenever $D[v][j] + w < D[u][j]$. Terminates early when a round yields zero route improvements.
- **Visual Trace:** Each round pulses all active metro tracks in blue (`#0065bd`) and reports how many routes improved (`Round 1: every router sends its vector to its neighbours, 18 routes improved`).

### Optimality Guarantee
In the **Algorithm Race** section, both algorithms run head-to-head on `Gateway → Endpoint_B` (and adapt dynamically if links are cut). Both engines verify that they converge to the exact same shortest path and minimum cost.

---

## 3. Network Topology & Sample Mesh Graph

The interactive topology mirrors a 7-router enterprise/metro backbone (`V = 7`, `E = 9`):

| ID | Station Name | Simulated IP | Coordinates `(X, Y)` |
| :-: | :--- | :--- | :--- |
| `0` | `Gateway` | `10.0.1.1` | `(60, 205)` |
| `1` | `Core_East` | `10.0.2.1` | `(200, 105)` |
| `2` | `Core_West` | `10.0.3.1` | `(200, 305)` |
| `3` | `Agg_North` | `10.0.4.1` | `(390, 105)` |
| `4` | `Agg_South` | `10.0.5.1` | `(390, 305)` |
| `5` | `Endpoint_A` | `10.0.6.1` | `(570, 125)` |
| `6` | `Endpoint_B` | `10.0.7.1` | `(570, 285)` |

**Weighted Bidirectional Links:**
- `Gateway ↔ Core_East` (cost `2`) | `Gateway ↔ Core_West` (cost `3`)
- `Core_East ↔ Agg_North` (cost `4`) | `Core_East ↔ Agg_South` (cost `1`)
- `Core_West ↔ Agg_North` (cost `2`) | `Core_West ↔ Agg_South` (cost `6`)
- `Agg_North ↔ Endpoint_A` (cost `3`) | `Agg_South ↔ Endpoint_B` (cost `2`) | `Endpoint_A ↔ Endpoint_B` (cost `1`)

> **Example Verification:** On the intact network, `Gateway → Endpoint_B` routes via `Gateway → Core_East → Agg_South → Endpoint_B` for a minimum cost of **5**. Cutting the `Core_East ↔ Agg_South` link forces automatic rerouting via `Gateway → Core_West → Agg_North → Endpoint_A → Endpoint_B` at cost **9**.

---

## 4. Interactive 3D & 2D Transit-Map Features

1. **Interactive 3D Metro Map (`MetroScene.tsx`):**
   - Orthographic camera at ~25° tilt with smooth pointer parallax and Lenis scroll-linked pullback.
   - Click any **source** station (green core) and **destination** station (red core) to compute and animate a route.
   - Click any **floating weight plate** to cut or restore a link mid-simulation and trigger live rerouting.
   - Yellow capsule train with envelope badge travels smoothly along the active glowing `TubeGeometry` path (`easeInOutCubic`).
   - Built with `frameloop="demand"` for near-zero idle GPU usage and capped `dpr` (`[1, 2]` desktop, `[1, 1.5]` mobile).
2. **Live Trace & Forwarding Table HUD:**
   - Switch between **Live trace** (step-by-step relaxation/exchange logs) and **Routing table** (source router's computed next-hop forwarding table to every destination).
3. **3D Algorithm Race (`Race.tsx` & `RaceScene.tsx`):**
   - Side-by-side spotlight cards with animated counters and a 3D two-track parallel race visualizing Dijkstra extractions vs Distance Vector rounds.
4. **Interactive OOP Blueprint (`Blueprint.tsx`):**
   - Accessible `radiogroup` for all 5 OOP pillars highlights matching classes and UML relationships (`triangle` inheritance, `diamond` composition, `arrow` polymorphism) while dimming non-matching elements.
5. **Packet Journal (`Journal.tsx`):**
   - Tracks `sent`, `delivered`, and `failed` packets. Dropped packets display a **Retry** button that re-queries `ApiClient` once links are restored.
6. **Accessibility & 2D SVG Fallback (`MetroSvgFallback.tsx`, `AccessibleMapControls.tsx`):**
   - Automatically renders the interactive 2D SVG map under `prefers-reduced-motion` or when WebGL is unavailable, with a manual `3D / 2D` view switcher.
   - Visually-hidden, keyboard-focusable controls mirror every 3D station and edge cut/restore button with `aria-live="polite"` trace updates.

---

## 5. Frontend Architecture (Packet Metro)

```text
App.tsx (Lenis Smooth Scroll + ScrollProgressBar + CustomCursor)
  ├── Hero (#map)      -> SplitText + Live Trace/Table HUD + MetroScene 3D / SVG Fallback
  ├── Marquee          -> Tilted infinite OOP & routing ticker
  ├── Race (#race)     -> Dijkstra vs Distance Vector SpotlightCards + 3D RaceScene + Verdict
  ├── Blueprint (#oop) -> 8-class UML SVG diagram + 5 OOP pillar radiogroup
  ├── Journal (#journal)-> Sent/Delivered/Failed counters + retryable packet table
  ├── ApiStrip         -> 5 REST endpoints with live request LED indicators
  └── /playground      -> Isolated UI motion primitives showcase
        │
        ▼
  Zustand Store (packet-metro/src/store/useMetro.ts)
        │
        ▼
  ApiClient Adapter (packet-metro/src/api/client.ts)
   ├── MockApiClient (src/api/mock.ts -> verbatim dij/dv in src/lib/routing.ts)
   └── HttpApiClient (src/api/http.ts -> VITE_API_URL C++ backend + automatic mock fallback)
```

---

## 6. REST API Contract & C++ Backend Swap

The UI interacts exclusively through the `ApiClient` interface (`src/api/client.ts`), lighting up the live API strip on every call:

| Trigger in UI | Method & Endpoint | Purpose |
| :--- | :--- | :--- |
| Station clicks | `POST /api/route` | Compute path and step trace (`dij` or `dv`) |
| Algorithm race | `POST /api/compare` | Run both engines and return optimality match |
| Routing table tab | `GET /api/tables` | Fetch computed next-hop forwarding table |
| Journal retry | `POST /api/packets/send` | Dispatch/retry packet across current topology |
| Weight plate click | `PUT /api/network/edges` | Cut or restore a weighted link |

To connect a live C++ HTTP backend, create `packet-metro/.env`:
```env
VITE_USE_MOCK_API=false
VITE_API_URL=http://localhost:8080
```
If the backend is unreachable, `HttpApiClient` displays a toast notification and falls back cleanly to `MockApiClient`.

---

## 7. Repository Structure

```text
packet-routing-simulator/
├── README.md                              # Complete project & OOP documentation
├── .gitignore                             # Excludes node_modules, dist, .exe, .env
├── OOPS CP/                               # Core C++ OOP Simulator Classes
│   ├── router.h                           # Router class declaration (encapsulation)
│   ├── link.h                             # Link class declaration (composition of Router*)
│   └── main.cpp                           # Console simulation driver
└── packet-metro/                          # React 18 + TypeScript + Three.js Frontend
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    ├── reference/packet_metro_concept.html
    ├── tests/smoke.spec.ts                # Playwright E2E smoke tests
    └── src/
        ├── api/                           # ApiClient interface, MockApiClient, HttpApiClient, contract tests
        ├── assets/                        # Haikei-style organic SVG blobs & wave divider
        ├── components/
        │   ├── scene/                     # MetroScene.tsx, RaceScene.tsx, MetroSvgFallback.tsx, AccessibleMapControls.tsx
        │   └── ui/                        # MagneticButton, SpotlightCard, SplitText, Marquee, AnimatedNumber, Navbar, Cursor
        ├── data/network.ts                # 7 stations, 9 weighted edges, 8 OOP classes & pillars
        ├── lib/                           # routing.ts (verbatim dij/dv), routing.test.ts, constants.ts
        ├── pages/Playground.tsx           # Isolated /playground component showcase
        ├── sections/                      # Hero, Race, Blueprint, Journal, ApiStrip, Footer
        ├── store/useMetro.ts              # Zustand state store
        └── styles/tokens.css              # Design tokens, fluid typography & accessibility rules
```

---

## 8. Setup, Build & Verification

### A. Compile & Run the C++ Simulator
```bash
cd "OOPS CP"
g++ -std=c++14 -Wall -Wextra main.cpp -o main
./main        # On Windows: main.exe
```

### B. Run the Packet Metro Web Frontend
```bash
cd packet-metro
npm install
npm run dev
```
Open `http://localhost:5173` (or `/playground` for isolated UI primitives).

### C. Typecheck, Unit Tests & Production Build
```bash
cd packet-metro
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm test            # Vitest unit & API contract tests
npm run build       # Production Vite bundle into dist/
```
