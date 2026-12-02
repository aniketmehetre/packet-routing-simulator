import { dij, dv, buildTable } from '../lib/routing';
import {
  emitApiCall,
  type AlgoType,
  type ApiClient,
  type CompareResponse,
  type PacketSendResponse,
  type RouteResponse,
} from './client';

export class MockApiClient implements ApiClient {
  async route(
    source: number,
    target: number,
    algo: AlgoType,
    cutEdges: ReadonlySet<number>
  ): Promise<RouteResponse> {
    emitApiCall('route');
    const res = algo === 'dij' ? dij(source, target, cutEdges) : dv(source, target, cutEdges);
    return {
      algo,
      source,
      target,
      steps: res.steps,
      path: res.path,
      cost: res.cost,
    };
  }

  async compare(
    source: number,
    target: number,
    cutEdges: ReadonlySet<number>
  ): Promise<CompareResponse> {
    emitApiCall('compare');
    const a = dij(source, target, cutEdges);
    const b = dv(source, target, cutEdges);
    return {
      dijkstra: { steps: a.steps, path: a.path, cost: a.cost },
      distanceVector: { steps: b.steps, path: b.path, cost: b.cost },
      optimalMatch: a.cost === b.cost,
    };
  }

  async tables(source: number, cutEdges: ReadonlySet<number>) {
    emitApiCall('tables');
    return buildTable(source, cutEdges);
  }

  async sendPacket(
    packetId: string,
    source: number,
    target: number,
    algo: AlgoType,
    cutEdges: ReadonlySet<number>
  ): Promise<PacketSendResponse> {
    emitApiCall('send');
    const res = algo === 'dij' ? dij(source, target, cutEdges) : dv(source, target, cutEdges);
    const delivered = res.path.length > 0 && res.cost < Infinity;
    return {
      packetId,
      delivered,
      path: res.path,
      cost: delivered ? res.cost : null,
    };
  }

  async setEdge(edgeId: number, cut: boolean): Promise<{ edgeId: number; cut: boolean }> {
    emitApiCall('edges');
    return { edgeId, cut };
  }
}

export const mockApiClient = new MockApiClient();
