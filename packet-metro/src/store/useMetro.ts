import { create } from 'zustand';
import { apiClient, type AlgoType, type ApiEndpointId } from '../api';
import { STATION_NAMES } from '../data/network';
import { TIMINGS } from '../lib/constants';
import type { ForwardingRow } from '../lib/routing';

export interface TraceLine {
  id: number;
  html: string;
  tone?: 'normal' | 'ok' | 'bad';
}

export interface JournalEntry {
  id: string;
  s: number;
  t: number;
  st: 'ok' | 'bad';
  path?: number[];
  cost?: number;
  flash?: boolean;
}

export interface PulseEvent {
  nodeId: number;
  color: string;
  seq: number;
}

interface MetroState {
  source: number | null;
  target: number | null;
  algo: AlgoType;
  cutEdges: Set<number>;
  busy: boolean;
  activeTab: 'trace' | 'table';
  traceLines: TraceLine[];
  forwardingRows: ForwardingRow[];
  activePath: number[];
  activePathColor: string;
  pathDrawProgress: number; // 0..1
  trainProgress: number; // 0..1
  trainVisible: boolean;
  pulseNode: PulseEvent | null;
  dvPulseSeq: number;
  journal: JournalEntry[];
  packetCounter: number;
  liveEndpoint: ApiEndpointId | null;
  toastMessage: string | null;
  force2D: boolean;
  reducedMotion: boolean;

  // Actions
  setReducedMotion: (val: boolean) => void;
  setForce2D: (val: boolean) => void;
  setToastMessage: (msg: string | null) => void;
  flashEndpoint: (ep: ApiEndpointId) => void;
  setTab: (tab: 'trace' | 'table') => void;
  setAlgo: (algo: AlgoType) => void;
  pickStation: (stationId: number) => void;
  toggleEdge: (edgeId: number) => Promise<void>;
  runRoute: () => Promise<void>;
  replayDemo: () => void;
  retryPacket: (index: number) => Promise<void>;
  initSeedJournal: () => Promise<void>;
}

let activeTimers: number[] = [];
let traceSeq = 0;
let pulseSeq = 0;
let endpointTimer: number | null = null;
let rafIds: number[] = [];

function clearAllPlayback() {
  activeTimers.forEach((id) => window.clearTimeout(id));
  activeTimers = [];
  rafIds.forEach((id) => window.cancelAnimationFrame(id));
  rafIds = [];
}

function animateValue(
  durationMs: number,
  delayMs: number,
  easing: (t: number) => number,
  onUpdate: (val: number) => void,
  onComplete?: () => void
) {
  const startTimer = window.setTimeout(() => {
    if (durationMs <= 0) {
      onUpdate(1);
      onComplete?.();
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const raw = Math.min(1, (now - start) / durationMs);
      onUpdate(easing(raw));
      if (raw < 1) {
        const id = window.requestAnimationFrame(tick);
        rafIds.push(id);
      } else {
        onComplete?.();
      }
    };
    const id = window.requestAnimationFrame(tick);
    rafIds.push(id);
  }, delayMs);
  activeTimers.push(startTimer);
}

const easeInOutQuad = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const useMetro = create<MetroState>((set, get) => ({
  source: null,
  target: null,
  algo: 'dij',
  cutEdges: new Set<number>(),
  busy: false,
  activeTab: 'trace',
  traceLines: [{ id: ++traceSeq, html: 'Pick a source station on the map.' }],
  forwardingRows: [],
  activePath: [],
  activePathColor: '#e4002b',
  pathDrawProgress: 0,
  trainProgress: 0,
  trainVisible: false,
  pulseNode: null,
  dvPulseSeq: 0,
  journal: [],
  packetCounter: 0,
  liveEndpoint: null,
  toastMessage: null,
  force2D: false,
  reducedMotion: false,

  setReducedMotion: (val) => set({ reducedMotion: val }),
  setForce2D: (val) => set({ force2D: val }),
  setToastMessage: (msg) => set({ toastMessage: msg }),

  flashEndpoint: (ep) => {
    if (endpointTimer) window.clearTimeout(endpointTimer);
    set({ liveEndpoint: ep });
    endpointTimer = window.setTimeout(() => {
      set({ liveEndpoint: null });
    }, TIMINGS.API_LIVE_FLASH_MS);
  },

  setTab: (tab) => {
    set({ activeTab: tab });
    const { source, target, cutEdges } = get();
    if (tab === 'table' && source !== null && target !== null) {
      apiClient.tables(source, cutEdges).then((rows) => {
        set({ forwardingRows: rows });
      });
    }
  },

  setAlgo: (algo) => {
    const { source, target, busy } = get();
    set({ algo });
    if (source !== null && target !== null && !busy) {
      void get().runRoute();
    }
  },

  pickStation: (i) => {
    const { busy, source, target } = get();
    if (busy) return;

    if (source === null || target !== null) {
      clearAllPlayback();
      set({
        source: i,
        target: null,
        activePath: [],
        pathDrawProgress: 0,
        trainVisible: false,
        trainProgress: 0,
        pulseNode: null,
        forwardingRows: [],
        traceLines: [{ id: ++traceSeq, html: `Source: <b>${STATION_NAMES[i]}</b>. Now pick a destination.` }],
      });
      return;
    }

    if (i === source) return;
    set({ target: i });
    void get().runRoute();
  },

  toggleEdge: async (edgeId) => {
    const { busy, cutEdges, source, target } = get();
    if (busy) return;
    const next = new Set(cutEdges);
    const willCut = !next.has(edgeId);
    if (willCut) next.add(edgeId);
    else next.delete(edgeId);

    set({ cutEdges: next });
    await apiClient.setEdge(edgeId, willCut);

    if (source !== null && target !== null) {
      void get().runRoute();
    }
  },

  runRoute: async () => {
    const { source, target, algo, cutEdges, reducedMotion } = get();
    if (source === null || target === null) return;

    clearAllPlayback();
    set({
      busy: true,
      activePath: [],
      pathDrawProgress: 0,
      trainVisible: false,
      trainProgress: 0,
      pulseNode: null,
      forwardingRows: [],
      traceLines: [
        {
          id: ++traceSeq,
          html: `<b>${algo === 'dij' ? 'Dijkstra' : 'Distance Vector'}</b>: ${STATION_NAMES[source]} → ${STATION_NAMES[target]}`,
        },
      ],
    });

    const result = await apiClient.route(source, target, algo, cutEdges);
    const col = algo === 'dij' ? '#e4002b' : '#0065bd';
    const gap = reducedMotion ? 0 : TIMINGS.STEP_GAP_MS;

    if (reducedMotion) {
      const stepLines: TraceLine[] = result.steps.map((s) => ({ id: ++traceSeq, html: s.html }));
      set((st) => ({ traceLines: [...st.traceLines, ...stepLines] }));
    } else {
      result.steps.forEach((step, idx) => {
        const timerId = window.setTimeout(() => {
          set((st) => ({
            traceLines: [...st.traceLines, { id: ++traceSeq, html: step.html }],
            pulseNode: step.u !== undefined ? { nodeId: step.u, color: col, seq: ++pulseSeq } : st.pulseNode,
            dvPulseSeq: step.all ? st.dvPulseSeq + 1 : st.dvPulseSeq,
          }));
        }, (idx + 1) * gap);
        activeTimers.push(timerId);
      });
    }

    const finishDelay = reducedMotion ? 0 : (result.steps.length + 1) * gap + TIMINGS.FINISH_SETTLE_MS;

    const finishTimer = window.setTimeout(async () => {
      const nextNum = get().packetCounter + 1;
      const pktId = `PKT-${String(nextNum).padStart(3, '0')}`;
      set({ packetCounter: nextNum });

      if (!result.path.length || result.cost === Infinity) {
        set((st) => ({
          traceLines: [
            ...st.traceLines,
            {
              id: ++traceSeq,
              html: `No route: <b>${STATION_NAMES[target]}</b> is unreachable. The packet is dropped.`,
              tone: 'bad',
            },
          ],
          journal: [...st.journal, { id: pktId, s: source, t: target, st: 'bad' }],
          busy: false,
        }));
        return;
      }

      set({
        activePath: result.path,
        activePathColor: col,
        pathDrawProgress: reducedMotion ? 1 : 0,
        trainVisible: true,
        trainProgress: reducedMotion ? 1 : 0,
      });

      const onArrival = async () => {
        const rows = await apiClient.tables(source, cutEdges);
        set((st) => ({
          traceLines: [
            ...st.traceLines,
            {
              id: ++traceSeq,
              html: `Delivered <b>${pktId}</b>: cost <b>${result.cost}</b>, ${result.path.length - 1} hops via ${result.path
                .map((i) => STATION_NAMES[i])
                .join(' → ')}`,
              tone: 'ok',
            },
          ],
          journal: [
            ...st.journal,
            { id: pktId, s: source, t: target, st: 'ok', path: result.path, cost: result.cost },
          ],
          forwardingRows: rows,
          busy: false,
        }));
      };

      if (reducedMotion) {
        void onArrival();
      } else {
        animateValue(TIMINGS.PATH_DRAW_MS, 0, easeInOutQuad, (v) => set({ pathDrawProgress: v }));
        animateValue(
          TIMINGS.TRAIN_DURATION_MS,
          TIMINGS.TRAIN_DELAY_MS,
          easeInOutCubic,
          (v) => set({ trainProgress: v }),
          () => {
            void onArrival();
          }
        );
      }
    }, finishDelay);

    activeTimers.push(finishTimer);
  },

  replayDemo: () => {
    const { busy, reducedMotion } = get();
    if (busy) return;
    clearAllPlayback();
    set({
      algo: 'dij',
      activeTab: 'trace',
      cutEdges: new Set<number>(),
      source: 0,
      target: null,
      activePath: [],
      pathDrawProgress: 0,
      trainVisible: false,
      trainProgress: 0,
      pulseNode: null,
      forwardingRows: [],
      traceLines: [{ id: ++traceSeq, html: `Source: <b>${STATION_NAMES[0]}</b>. Now pick a destination.` }],
    });

    const waitTimer = window.setTimeout(() => {
      set({ target: 6 });
      void get().runRoute();
    }, reducedMotion ? 20 : TIMINGS.DEMO_WAIT_MS);
    activeTimers.push(waitTimer);
  },

  retryPacket: async (index) => {
    const { journal, algo, cutEdges } = get();
    const targetEntry = journal[index];
    if (!targetEntry || targetEntry.st === 'ok') return;

    const res = await apiClient.sendPacket(
      targetEntry.id,
      targetEntry.s,
      targetEntry.t,
      algo,
      cutEdges
    );

    if (!res.delivered) {
      set({
        toastMessage: `Packet ${targetEntry.id} still unreachable — restore a cut link first.`,
      });
      return;
    }

    set((st) => ({
      journal: st.journal.map((item, idx) =>
        idx === index
          ? { ...item, st: 'ok', path: res.path, cost: res.cost ?? undefined, flash: true }
          : item
      ),
    }));

    window.setTimeout(() => {
      set((st) => ({
        journal: st.journal.map((item, idx) => (idx === index ? { ...item, flash: false } : item)),
      }));
    }, 900);
  },

  initSeedJournal: async () => {
    if (get().journal.length > 0) return;
    const seeds: Array<[number, number, 'ok' | 'bad']> = [
      [0, 6, 'ok'],
      [0, 5, 'ok'],
      [2, 6, 'ok'],
      [2, 5, 'bad'],
    ];

    const entries: JournalEntry[] = [];
    let count = 0;

    for (const [s, t, status] of seeds) {
      count += 1;
      const id = `PKT-${String(count).padStart(3, '0')}`;
      if (status === 'ok') {
        const res = await apiClient.route(s, t, 'dij', new Set());
        entries.push({ id, s, t, st: 'ok', path: res.path, cost: res.cost });
      } else {
        entries.push({ id, s, t, st: 'bad' });
      }
    }

    set({ journal: entries, packetCounter: count });
  },
}));
