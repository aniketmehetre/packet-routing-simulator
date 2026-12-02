import { describe, it, expect } from 'vitest';
import { dij, dv, buildTable } from './routing';
import { STATION_NAMES } from '../data/network';

describe('Routing Algorithms (Dijkstra & Distance Vector 1:1 Port)', () => {
  it('Dijkstra and Distance Vector agree on optimal cost for every source/destination pair on the full network', () => {
    for (let s = 0; s < STATION_NAMES.length; s++) {
      for (let t = 0; t < STATION_NAMES.length; t++) {
        if (s === t) continue;
        const dRes = dij(s, t);
        const dvRes = dv(s, t);
        expect(dRes.cost).toBe(dvRes.cost);
        expect(dRes.path[0]).toBe(s);
        expect(dRes.path[dRes.path.length - 1]).toBe(t);
        expect(dvRes.path[0]).toBe(s);
        expect(dvRes.path[dvRes.path.length - 1]).toBe(t);
      }
    }
  });

  it('computes Gateway -> Endpoint_B hand-verified optimal path: Gateway(0)->Core_East(1)->Agg_South(4)->Endpoint_B(6) with cost 5', () => {
    // 0->1 (2) + 1->4 (1) + 4->6 (2) = 5
    const dRes = dij(0, 6);
    const dvRes = dv(0, 6);
    expect(dRes.cost).toBe(5);
    expect(dRes.path).toEqual([0, 1, 4, 6]);
    expect(dvRes.cost).toBe(5);
    expect(dvRes.path).toEqual([0, 1, 4, 6]);
  });

  it('reroutes cleanly when Core_East -> Agg_South (edge 3) is cut', () => {
    // Cutting edge 3 (1<->4, cost 1):
    // Gateway(0)->Core_East(1)=2, Core_East(1)->Agg_North(3)=4, Agg_North(3)->Endpoint_A(5)=3, Endpoint_A(5)->Endpoint_B(6)=1 -> 10
    // Or Gateway(0)->Core_West(2)=3, Core_West(2)->Agg_North(3)=2, Agg_North(3)->Endpoint_A(5)=3, Endpoint_A(5)->Endpoint_B(6)=1 -> 9
    // Or Gateway(0)->Core_West(2)=3, Core_West(2)->Agg_South(4)=6, Agg_South(4)->Endpoint_B(6)=2 -> 11
    const cuts = new Set([3]);
    const dRes = dij(0, 6, cuts);
    const dvRes = dv(0, 6, cuts);
    expect(dRes.cost).toBe(9);
    expect(dRes.path).toEqual([0, 2, 3, 5, 6]);
    expect(dvRes.cost).toBe(9);
  });

  it('marks Endpoint_A unreachable when both incident links (edge 6 and edge 8) are cut, while Endpoint_B stays reachable', () => {
    // Edge 6: Agg_North(3)-Endpoint_A(5); Edge 8: Endpoint_A(5)-Endpoint_B(6)
    const cuts = new Set([6, 8]);
    const dToA = dij(0, 5, cuts);
    const dvToA = dv(0, 5, cuts);
    expect(dToA.path).toEqual([]);
    expect(dToA.cost).toBe(Infinity);
    expect(dvToA.path).toEqual([]);
    expect(dvToA.cost).toBe(Infinity);

    // Endpoint_B is still reachable via Gateway->Core_East->Agg_South->Endpoint_B (cost 5)
    const dToB = dij(0, 6, cuts);
    expect(dToB.cost).toBe(5);
    expect(dToB.path).toEqual([0, 1, 4, 6]);
  });

  it('builds forwarding table for Gateway showing next hops for all 6 other routers', () => {
    const rows = buildTable(0);
    expect(rows.length).toBe(6);
    const endB = rows.find((r) => r.toId === 6);
    expect(endB?.cost).toBe(5);
    expect(endB?.nextHopName).toBe('Core_East');
    expect(endB?.reachable).toBe(true);
  });
});
