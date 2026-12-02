// Pure routing algorithms ported 1:1 from reference/packet_metro_concept.html
// Rule 3: Never alter the core algorithm logic of dij() or dv().

import { EDGES, STATION_NAMES } from '../data/network';

export interface RouteStep {
  u?: number;
  all?: boolean;
  html: string;
}

export interface DijkstraResult {
  d: number[];
  p: number[];
  steps: RouteStep[];
  path: number[];
  cost: number;
}

export interface DistanceVectorResult {
  steps: RouteStep[];
  path: number[];
  cost: number;
}

export interface ForwardingRow {
  toId: number;
  toName: string;
  cost: number;
  nextHopName: string;
  reachable: boolean;
}

/**
 * Builds an undirected weighted adjacency list excluding cut edges.
 */
export function buildAdjacency(cutEdges: ReadonlySet<number>): Array<Array<[number, number]>> {
  const a: Array<Array<[number, number]>> = STATION_NAMES.map(() => []);
  EDGES.forEach((edge, i) => {
    if (!cutEdges.has(i)) {
      a[edge.u].push([edge.v, edge.cost]);
      a[edge.v].push([edge.u, edge.cost]);
    }
  });
  return a;
}

/**
 * Verbatim port of dij(s, t) from packet_metro_concept.html.
 */
export function dij(s: number, t: number, cutEdges: ReadonlySet<number> = new Set()): DijkstraResult {
  const a = buildAdjacency(cutEdges);
  const d = STATION_NAMES.map(() => Infinity);
  const p = STATION_NAMES.map(() => -1);
  const dn = new Set<number>();
  const steps: RouteStep[] = [];
  d[s] = 0;

  for (;;) {
    let u = -1;
    d.forEach((x, i) => {
      if (!dn.has(i) && x < Infinity && (u < 0 || x < d[u])) {
        u = i;
      }
    });
    if (u < 0) break;
    dn.add(u);
    const rel: string[] = [];
    a[u].forEach(([v, w]) => {
      if (!dn.has(v) && d[u] + w < d[v]) {
        d[v] = d[u] + w;
        p[v] = u;
        rel.push(`${STATION_NAMES[v]}=${d[v]}`);
      }
    });
    steps.push({
      u,
      html: `Extract <b>${STATION_NAMES[u]}</b> (cost ${d[u]}) → ${rel.length ? 'relax ' + rel.join(', ') : 'nothing to relax'}`,
    });
    if (u === t) break;
  }

  const path: number[] = [];
  if (t >= 0 && d[t] < Infinity) {
    for (let x = t; x >= 0; x = p[x]) {
      path.unshift(x);
    }
  }

  return { d, p, steps, path, cost: t >= 0 ? d[t] : 0 };
}

/**
 * Verbatim port of dv(s, t) from packet_metro_concept.html.
 */
export function dv(s: number, t: number, cutEdges: ReadonlySet<number> = new Set()): DistanceVectorResult {
  const a = buildAdjacency(cutEdges);
  const n = STATION_NAMES.length;
  let D = STATION_NAMES.map((_, i) => STATION_NAMES.map((__, j) => (i === j ? 0 : Infinity)));
  const nh = STATION_NAMES.map(() => STATION_NAMES.map(() => -1));
  const steps: RouteStep[] = [];

  for (let r = 1; r < 9; r++) {
    const N = D.map((x) => [...x]);
    let ch = 0;
    for (let u = 0; u < n; u++) {
      a[u].forEach(([v, w]) => {
        for (let j = 0; j < n; j++) {
          if (D[v][j] + w < N[u][j]) {
            N[u][j] = D[v][j] + w;
            nh[u][j] = v;
            ch++;
          }
        }
      });
    }
    D = N;
    if (!ch) break;
    steps.push({
      all: true,
      html: `Round ${r}: every router sends its vector to its neighbours, <b>${ch}</b> routes improved`,
    });
  }

  const path: number[] = [s];
  let x = s;
  if (D[s][t] < Infinity) {
    while (x !== t && path.length < 9) {
      x = nh[x][t];
      path.push(x);
    }
  } else {
    path.length = 0;
  }

  return { steps, path, cost: D[s][t] };
}

/**
 * Verbatim port of forwarding-table builder table() from packet_metro_concept.html.
 */
export function buildTable(s: number, cutEdges: ReadonlySet<number> = new Set()): ForwardingRow[] {
  const r = dij(s, -1, cutEdges);
  const hop = (j: number) => {
    let x = j;
    while (r.p[x] !== s && r.p[x] >= 0) {
      x = r.p[x];
    }
    return x;
  };

  return STATION_NAMES.map((name, j) => ({
    toId: j,
    toName: name,
    cost: r.d[j],
    nextHopName: r.d[j] < Infinity ? STATION_NAMES[hop(j)] : 'unreachable',
    reachable: r.d[j] < Infinity,
  })).filter((row) => row.toId !== s);
}
