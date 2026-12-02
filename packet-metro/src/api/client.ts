import type { ForwardingRow, RouteStep } from '../lib/routing';

export type AlgoType = 'dij' | 'dv';
export type ApiEndpointId = 'route' | 'compare' | 'tables' | 'send' | 'edges';

export interface RouteResponse {
  algo: AlgoType;
  source: number;
  target: number;
  steps: RouteStep[];
  path: number[];
  cost: number;
}

export interface CompareResponse {
  dijkstra: { steps: RouteStep[]; path: number[]; cost: number };
  distanceVector: { steps: RouteStep[]; path: number[]; cost: number };
  optimalMatch: boolean;
}

export interface PacketSendResponse {
  packetId: string;
  delivered: boolean;
  path: number[];
  cost: number | null;
}

export interface ApiClient {
  route(source: number, target: number, algo: AlgoType, cutEdges: ReadonlySet<number>): Promise<RouteResponse>;
  compare(source: number, target: number, cutEdges: ReadonlySet<number>): Promise<CompareResponse>;
  tables(source: number, cutEdges: ReadonlySet<number>): Promise<ForwardingRow[]>;
  sendPacket(
    packetId: string,
    source: number,
    target: number,
    algo: AlgoType,
    cutEdges: ReadonlySet<number>
  ): Promise<PacketSendResponse>;
  setEdge(edgeId: number, cut: boolean): Promise<{ edgeId: number; cut: boolean }>;
}

type ApiListener = (endpoint: ApiEndpointId) => void;
const listeners = new Set<ApiListener>();

export function onApiCall(listener: ApiListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitApiCall(endpoint: ApiEndpointId): void {
  listeners.forEach((fn) => fn(endpoint));
}
