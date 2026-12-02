// 1:1 Interactive SVG transit map ported from reference/packet_metro_concept.html
// Serves as instant lazy-load poster and accessible/reduced-motion/no-WebGL fallback.
import { useMemo } from 'react';
import { EDGES, STATIONS } from '../../data/network';
import { useMetro } from '../../store/useMetro';

export function MetroSvgFallback() {
  const source = useMetro((s) => s.source);
  const target = useMetro((s) => s.target);
  const cutEdges = useMetro((s) => s.cutEdges);
  const busy = useMetro((s) => s.busy);
  const activePath = useMetro((s) => s.activePath);
  const activePathColor = useMetro((s) => s.activePathColor);
  const pathDrawProgress = useMetro((s) => s.pathDrawProgress);
  const trainVisible = useMetro((s) => s.trainVisible);
  const trainProgress = useMetro((s) => s.trainProgress);
  const pulseNode = useMetro((s) => s.pulseNode);
  const dvPulseSeq = useMetro((s) => s.dvPulseSeq);
  const pickStation = useMetro((s) => s.pickStation);
  const toggleEdge = useMetro((s) => s.toggleEdge);

  // Compute polyline length and train coordinate along activePath
  const pathInfo = useMemo(() => {
    if (activePath.length < 2) return null;
    const pts = activePath.map((idx) => ({ x: STATIONS[idx].x2d, y: STATIONS[idx].y2d }));
    const segLengths: number[] = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segLengths.push(len);
      total += len;
    }

    const dist = Math.max(0, Math.min(1, trainProgress)) * total;
    let acc = 0;
    let trainPos = pts[pts.length - 1];
    for (let i = 0; i < segLengths.length; i++) {
      if (acc + segLengths[i] >= dist) {
        const localT = segLengths[i] > 0 ? (dist - acc) / segLengths[i] : 0;
        trainPos = {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * localT,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * localT,
        };
        break;
      }
      acc += segLengths[i];
    }

    return {
      pointsAttr: pts.map((p) => `${p.x},${p.y}`).join(' '),
      total,
      trainPos,
    };
  }, [activePath, trainProgress]);

  return (
    <svg
      className="w-full block select-none"
      viewBox="0 0 640 410"
      role="img"
      aria-label="Mesh network drawn as a transit map"
    >
      {/* Subtle blueprint grid */}
      <defs>
        <pattern id="metroGrid2D" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(11,19,32,0.045)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="640" height="410" fill="#f3f5f7" rx="18" />
      <rect width="640" height="410" fill="url(#metroGrid2D)" rx="18" />

      {/* Network Links */}
      <g>
        {EDGES.map((edge) => {
          const isCut = cutEdges.has(edge.id);
          const u = STATIONS[edge.u];
          const v = STATIONS[edge.v];
          return (
            <g key={edge.id} style={{ opacity: dvPulseSeq > 0 && busy ? 0.85 : 1 }}>
              <line
                x1={u.x2d}
                y1={u.y2d}
                x2={v.x2d}
                y2={v.y2d}
                stroke="#ffffff"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <line
                x1={u.x2d}
                y1={u.y2d}
                x2={v.x2d}
                y2={v.y2d}
                stroke={isCut ? '#dde1e7' : '#c9cfd6'}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={isCut ? '3 14' : undefined}
              />
            </g>
          );
        })}
      </g>

      {/* Active Route Overlay */}
      {pathInfo && (
        <g>
          <polyline
            points={pathInfo.pointsAttr}
            fill="none"
            stroke="#ffffff"
            strokeWidth="20"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={pathInfo.total}
            strokeDashoffset={pathInfo.total * (1 - pathDrawProgress)}
          />
          <polyline
            points={pathInfo.pointsAttr}
            fill="none"
            stroke={activePathColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={pathInfo.total}
            strokeDashoffset={pathInfo.total * (1 - pathDrawProgress)}
          />
        </g>
      )}

      {/* Algorithm step pulse */}
      {pulseNode && (
        <circle
          key={pulseNode.seq}
          cx={STATIONS[pulseNode.nodeId].x2d}
          cy={STATIONS[pulseNode.nodeId].y2d}
          r="28"
          fill="none"
          stroke={pulseNode.color}
          strokeWidth="4"
          opacity="0.65"
        />
      )}

      {/* Link Weight Pills */}
      <g>
        {EDGES.map((edge) => {
          const isCut = cutEdges.has(edge.id);
          const u = STATIONS[edge.u];
          const v = STATIONS[edge.v];
          const mx = (u.x2d + v.x2d) / 2;
          const my = (u.y2d + v.y2d) / 2;

          return (
            <g
              key={edge.id}
              className="pill cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`Link ${u.name} to ${v.name}, cost ${edge.cost}, click to ${isCut ? 'restore' : 'cut'}`}
              onClick={() => {
                if (!busy) void toggleEdge(edge.id);
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !busy) {
                  e.preventDefault();
                  void toggleEdge(edge.id);
                }
              }}
            >
              <rect
                x={mx - 17}
                y={my - 12}
                width="34"
                height="24"
                rx="12"
                fill="#ffffff"
                stroke={isCut ? '#aab2bf' : '#0b1320'}
                strokeWidth="2.5"
                strokeDasharray={isCut ? '3 3' : undefined}
              />
              <text
                x={mx}
                y={my + 5}
                textAnchor="middle"
                fontFamily="var(--font-display)"
                fontWeight="800"
                fontSize="13"
                fill={isCut ? '#aab2bf' : '#0b1320'}
              >
                {edge.cost}
              </text>
            </g>
          );
        })}
      </g>

      {/* Stations */}
      <g>
        {STATIONS.map((st) => {
          const isSource = st.id === source;
          const isTarget = st.id === target;
          const strokeCol = isSource ? '#00a651' : isTarget ? '#e4002b' : '#0b1320';
          const below = st.y2d > 200;

          return (
            <g
              key={st.id}
              className="st cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`${st.name}${isSource ? ', source' : isTarget ? ', destination' : ''}`}
              onClick={() => pickStation(st.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pickStation(st.id);
                }
              }}
            >
              <circle cx={st.x2d} cy={st.y2d} r="16" fill="#ffffff" stroke={strokeCol} strokeWidth="6" />
              {(isSource || isTarget) && (
                <circle cx={st.x2d} cy={st.y2d} r="7" fill={isSource ? '#00a651' : '#e4002b'} />
              )}
              <text
                x={st.x2d}
                y={st.y2d + (below ? 38 : -26)}
                textAnchor="middle"
                fontFamily="var(--font-display)"
                fontWeight="800"
                fontSize="13"
                fill="#0b1320"
              >
                {st.name}
              </text>
              {(isSource || isTarget) && (
                <text
                  x={st.x2d}
                  y={st.y2d + (below ? 52 : -40)}
                  textAnchor="middle"
                  fontFamily="var(--font-display)"
                  fontWeight="900"
                  fontSize="11"
                  fill={isSource ? '#00a651' : '#e4002b'}
                >
                  {isSource ? 'FROM' : 'TO'}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* Yellow Train Capsule */}
      {trainVisible && pathInfo && (
        <g transform={`translate(${pathInfo.trainPos.x}, ${pathInfo.trainPos.y})`}>
          <circle r="15" fill="#ffd100" stroke="#0b1320" strokeWidth="5" />
          <path
            d="M-6 -3h12v7h-12zM-6 -3l6 4.5l6 -4.5"
            fill="none"
            stroke="#0b1320"
            strokeWidth="2"
          />
        </g>
      )}
    </svg>
  );
}
