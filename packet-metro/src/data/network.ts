// Station names, 2D SVG coordinates (640x410), weighted edges, and OOP blueprint data
// Ported verbatim from reference/packet_metro_concept.html

export interface StationMeta {
  id: number;
  name: string;
  ip: string;
  x2d: number;
  y2d: number;
  // 3D world coordinates mapped via x = (X - 320)/40, z = (Y - 205)/40
  position3d: [number, number, number];
}

export interface EdgeDef {
  id: number;
  u: number;
  v: number;
  cost: number;
}

export type PillarKey = 'enc' | 'abs' | 'inh' | 'pol' | 'com';

export interface OopClassBox {
  id: number;
  name: string;
  x: number;
  y: number;
  width: number;
  subtitle: string;
  pillars: PillarKey[];
  isAbstract?: boolean;
}

export interface OopClassLink {
  from: number;
  to: number;
  marker: 'tri' | 'dia' | 'ar';
  pillar: PillarKey;
}

export const STATION_NAMES: readonly string[] = [
  'Gateway',
  'Core_East',
  'Core_West',
  'Agg_North',
  'Agg_South',
  'Endpoint_A',
  'Endpoint_B',
];

export const STATION_XY: readonly [number, number][] = [
  [60, 205],
  [200, 105],
  [200, 305],
  [390, 105],
  [390, 305],
  [570, 125],
  [570, 285],
];

export const STATIONS: StationMeta[] = STATION_NAMES.map((name, id) => {
  const [x2d, y2d] = STATION_XY[id];
  return {
    id,
    name,
    ip: `10.0.${id + 1}.1`,
    x2d,
    y2d,
    position3d: [(x2d - 320) / 40, 0, (y2d - 205) / 40],
  };
});

export const EDGES: readonly EdgeDef[] = [
  { id: 0, u: 0, v: 1, cost: 2 },
  { id: 1, u: 0, v: 2, cost: 3 },
  { id: 2, u: 1, v: 3, cost: 4 },
  { id: 3, u: 1, v: 4, cost: 1 },
  { id: 4, u: 2, v: 3, cost: 2 },
  { id: 5, u: 2, v: 4, cost: 6 },
  { id: 6, u: 3, v: 5, cost: 3 },
  { id: 7, u: 4, v: 6, cost: 2 },
  { id: 8, u: 5, v: 6, cost: 1 },
];

export const MARQUEE_TERMS: readonly string[] = [
  'Encapsulation',
  'Abstraction',
  'Inheritance',
  'Polymorphism',
  'Composition',
  'next hop',
  'O((V + E) log V)',
  'Bellman-Ford',
  'link-state',
  'PKT-001',
];

export const OOP_PILLARS: Record<PillarKey, { title: string; description: string }> = {
  enc: {
    title: 'Encapsulation',
    description:
      'Node, Edge, Network, Packet and PacketSimulator keep their members private and expose validated getters and setters.',
  },
  abs: {
    title: 'Abstraction',
    description:
      'RoutingAlgorithm is an abstract class. Callers see findShortestPath() and buildAllRoutingTables(), and nothing about heaps or distance vectors.',
  },
  inh: {
    title: 'Inheritance',
    description:
      'DijkstraRouter and DistanceVectorRouter publicly inherit from RoutingAlgorithm and share its interface.',
  },
  pol: {
    title: 'Runtime polymorphism',
    description:
      'PacketSimulator holds a RoutingAlgorithm reference. The virtual call picks Dijkstra or Distance Vector at runtime: flip the toggle on the map to see one call site run two strategies.',
  },
  com: {
    title: 'Composition',
    description:
      'Network is built from Node and Edge objects, and PacketSimulator aggregates Packet objects. The parts live and die with the whole.',
  },
};

export const OOP_BOXES: readonly OopClassBox[] = [
  { id: 0, name: 'RoutingAlgorithm', x: 400, y: 45, width: 210, subtitle: 'abstract · pure virtual', pillars: ['abs', 'inh', 'pol'], isAbstract: true },
  { id: 1, name: 'DijkstraRouter', x: 190, y: 150, width: 170, subtitle: 'priority_queue', pillars: ['inh', 'pol'] },
  { id: 2, name: 'DistanceVectorRouter', x: 610, y: 150, width: 190, subtitle: 'Bellman-Ford rounds', pillars: ['inh', 'pol'] },
  { id: 3, name: 'PacketSimulator', x: 400, y: 150, width: 170, subtitle: 'uses RoutingAlgorithm&', pillars: ['pol', 'enc', 'com'] },
  { id: 4, name: 'Network', x: 200, y: 290, width: 150, subtitle: 'adjacency list', pillars: ['enc', 'com'] },
  { id: 5, name: 'Packet', x: 600, y: 290, width: 130, subtitle: 'PKT-001 …', pillars: ['enc', 'com'] },
  { id: 6, name: 'Node', x: 110, y: 385, width: 110, subtitle: 'router', pillars: ['enc', 'com'] },
  { id: 7, name: 'Edge', x: 290, y: 385, width: 110, subtitle: 'link + cost', pillars: ['enc', 'com'] },
];

export const OOP_LINKS: readonly OopClassLink[] = [
  { from: 1, to: 0, marker: 'tri', pillar: 'inh' },
  { from: 2, to: 0, marker: 'tri', pillar: 'inh' },
  { from: 3, to: 0, marker: 'ar', pillar: 'pol' },
  { from: 4, to: 6, marker: 'dia', pillar: 'com' },
  { from: 4, to: 7, marker: 'dia', pillar: 'com' },
  { from: 3, to: 5, marker: 'dia', pillar: 'com' },
];

export const API_ENDPOINTS = [
  { id: 'route', label: 'Station clicks', method: 'POST', path: '/api/route' },
  { id: 'compare', label: 'Algorithm race', method: 'POST', path: '/api/compare' },
  { id: 'tables', label: 'Routing table tab', method: 'GET', path: '/api/tables' },
  { id: 'send', label: 'Journal and retry', method: 'POST', path: '/api/packets/send' },
  { id: 'edges', label: 'Cut or restore a link', method: 'PUT', path: '/api/network/edges' },
] as const;
