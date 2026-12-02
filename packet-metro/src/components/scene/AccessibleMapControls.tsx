// Visually-hidden keyboard mirror of the 3D scene so keyboard-only and screen-reader users
// can trigger every station pick and link cut/restore action cleanly.
import { EDGES, STATIONS } from '../../data/network';
import { useMetro } from '../../store/useMetro';

export function AccessibleMapControls() {
  const source = useMetro((s) => s.source);
  const target = useMetro((s) => s.target);
  const cutEdges = useMetro((s) => s.cutEdges);
  const busy = useMetro((s) => s.busy);
  const pickStation = useMetro((s) => s.pickStation);
  const toggleEdge = useMetro((s) => s.toggleEdge);

  return (
    <div className="sr-only-focusable" aria-label="Keyboard accessible network controls">
      <p className="font-display font-bold text-xs uppercase tracking-wider text-[#0b1320] mb-2">
        Keyboard Network Controls (Stations &amp; Links)
      </p>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {STATIONS.map((st) => {
          const isSource = st.id === source;
          const isTarget = st.id === target;
          return (
            <button
              key={st.id}
              type="button"
              disabled={busy}
              onClick={() => pickStation(st.id)}
              className="px-2.5 py-1 text-xs font-bold rounded-full border border-[#0b1320] bg-white text-[#0b1320]"
            >
              {st.name}
              {isSource ? ' (Source)' : isTarget ? ' (Destination)' : ''}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {EDGES.map((edge) => {
          const isCut = cutEdges.has(edge.id);
          return (
            <button
              key={edge.id}
              type="button"
              disabled={busy}
              onClick={() => void toggleEdge(edge.id)}
              className="px-2 py-1 text-xs font-medium rounded border border-[#0b1320]/40 bg-white text-[#0b1320]"
            >
              {STATIONS[edge.u].name}–{STATIONS[edge.v].name} (cost {edge.cost}): {isCut ? 'Restore' : 'Cut'}
            </button>
          );
        })}
      </div>
    </div>
  );
}
