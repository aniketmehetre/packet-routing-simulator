// Prompt 13: Real C++ backend HTTP ApiClient implementation with mock fallback.
// TODO: Align JSON request/response DTOs once the C++ HTTP server schemas are finalized.

import {
  emitApiCall,
  type AlgoType,
  type ApiClient,
  type CompareResponse,
  type PacketSendResponse,
  type RouteResponse,
} from './client';
import { mockApiClient } from './mock';
import type { ForwardingRow } from '../lib/routing';

export interface BackendRoutePayload {
  // TODO: Verify exact field names expected by C++ POST /api/route
  sourceId: number;
  targetId: number;
  algorithm: AlgoType;
  disabledEdgeIds: number[];
}

export interface BackendToastHandler {
  (message: string): void;
}

let toastNotifier: BackendToastHandler | null = null;

export function setApiToastHandler(handler: BackendToastHandler | null): void {
  toastNotifier = handler;
}

export class HttpApiClient implements ApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private async requestWithFallback<T>(
    endpoint: 'route' | 'compare' | 'tables' | 'send' | 'edges',
    path: string,
    init: RequestInit,
    fallback: () => Promise<T>
  ): Promise<T> {
    emitApiCall(endpoint);
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...init.headers,
        },
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'unreachable';
      toastNotifier?.(`C++ backend (${this.baseUrl}) ${reason} — using local engine fallback.`);
      return fallback();
    }
  }

  async route(
    source: number,
    target: number,
    algo: AlgoType,
    cutEdges: ReadonlySet<number>
  ): Promise<RouteResponse> {
    const payload: BackendRoutePayload = {
      sourceId: source,
      targetId: target,
      algorithm: algo,
      disabledEdgeIds: Array.from(cutEdges),
    };
    return this.requestWithFallback(
      'route',
      '/api/route',
      { method: 'POST', body: JSON.stringify(payload) },
      () => mockApiClient.route(source, target, algo, cutEdges)
    );
  }

  async compare(
    source: number,
    target: number,
    cutEdges: ReadonlySet<number>
  ): Promise<CompareResponse> {
    // TODO: Confirm C++ POST /api/compare body format
    return this.requestWithFallback(
      'compare',
      '/api/compare',
      {
        method: 'POST',
        body: JSON.stringify({ sourceId: source, targetId: target, disabledEdgeIds: Array.from(cutEdges) }),
      },
      () => mockApiClient.compare(source, target, cutEdges)
    );
  }

  async tables(source: number, cutEdges: ReadonlySet<number>): Promise<ForwardingRow[]> {
    // TODO: Confirm C++ GET /api/tables query format
    const disabled = Array.from(cutEdges).join(',');
    return this.requestWithFallback(
      'tables',
      `/api/tables?source=${source}&disabled=${disabled}`,
      { method: 'GET' },
      () => mockApiClient.tables(source, cutEdges)
    );
  }

  async sendPacket(
    packetId: string,
    source: number,
    target: number,
    algo: AlgoType,
    cutEdges: ReadonlySet<number>
  ): Promise<PacketSendResponse> {
    // TODO: Confirm C++ POST /api/packets/send payload schema
    return this.requestWithFallback(
      'send',
      '/api/packets/send',
      {
        method: 'POST',
        body: JSON.stringify({
          packetId,
          sourceId: source,
          targetId: target,
          algorithm: algo,
          disabledEdgeIds: Array.from(cutEdges),
        }),
      },
      () => mockApiClient.sendPacket(packetId, source, target, algo, cutEdges)
    );
  }

  async setEdge(edgeId: number, cut: boolean): Promise<{ edgeId: number; cut: boolean }> {
    // TODO: Confirm C++ PUT /api/network/edges payload schema
    return this.requestWithFallback(
      'edges',
      '/api/network/edges',
      { method: 'PUT', body: JSON.stringify({ edgeId, cut }) },
      () => mockApiClient.setEdge(edgeId, cut)
    );
  }
}
