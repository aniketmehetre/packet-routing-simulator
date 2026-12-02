import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MockApiClient } from './mock';
import { HttpApiClient } from './http';

describe('ApiClient Contract Tests (MockApiClient vs HttpApiClient fallback)', () => {
  const mock = new MockApiClient();
  const http = new HttpApiClient('http://127.0.0.1:9999');

  beforeEach(() => {
    // Ensure fetch throws immediately in unit test so HttpApiClient exercises its mock fallback
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Connection refused')));
    // Provide minimal window timer stubs if running in pure node
    if (typeof globalThis.window === 'undefined') {
      (globalThis as unknown as { window: typeof globalThis }).window = globalThis;
    }
  });

  it('route() returns identical path and cost on both clients', async () => {
    const a = await mock.route(0, 6, 'dij', new Set());
    const b = await http.route(0, 6, 'dij', new Set());
    expect(b.path).toEqual(a.path);
    expect(b.cost).toBe(a.cost);
  });

  it('compare() agrees on optimalMatch across both clients', async () => {
    const a = await mock.compare(0, 6, new Set());
    const b = await http.compare(0, 6, new Set());
    expect(b.optimalMatch).toBe(true);
    expect(b.dijkstra.cost).toBe(a.dijkstra.cost);
    expect(b.distanceVector.cost).toBe(a.distanceVector.cost);
  });

  it('tables() returns all 6 destination forwarding rows for Gateway', async () => {
    const a = await mock.tables(0, new Set());
    const b = await http.tables(0, new Set());
    expect(a.length).toBe(6);
    expect(b).toEqual(a);
  });
});
