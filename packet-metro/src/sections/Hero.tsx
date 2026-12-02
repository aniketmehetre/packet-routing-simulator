import { Suspense, lazy, useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Box, Layers } from 'lucide-react';
import { HeroBlobs } from '../assets/HeroBlobs';
import { SplitText } from '../components/ui/SplitText';
import { MetroSvgFallback } from '../components/scene/MetroSvgFallback';
import { AccessibleMapControls } from '../components/scene/AccessibleMapControls';
import { useMetro } from '../store/useMetro';
import { UI_TRANSITION } from '../lib/constants';

const MetroScene = lazy(() => import('../components/scene/MetroScene'));

interface HeroProps {
  scrollProgress: number;
}

export function Hero({ scrollProgress }: HeroProps) {
  const prefersReduced = useReducedMotion();
  const algo = useMetro((s) => s.algo);
  const busy = useMetro((s) => s.busy);
  const activeTab = useMetro((s) => s.activeTab);
  const traceLines = useMetro((s) => s.traceLines);
  const forwardingRows = useMetro((s) => s.forwardingRows);
  const source = useMetro((s) => s.source);
  const target = useMetro((s) => s.target);
  const force2D = useMetro((s) => s.force2D);
  const reducedMotion = useMetro((s) => s.reducedMotion);

  const setAlgo = useMetro((s) => s.setAlgo);
  const setTab = useMetro((s) => s.setTab);
  const setForce2D = useMetro((s) => s.setForce2D);

  const [hasWebGL, setHasWebGL] = useState(true);

  useEffect(() => {
    try {
      const c = document.createElement('canvas');
      if (!(c.getContext('webgl2') || c.getContext('webgl'))) {
        setHasWebGL(false);
      }
    } catch {
      setHasWebGL(false);
    }
  }, []);

  const show2D = force2D || reducedMotion || !hasWebGL;

  return (
    <header id="map" className="relative pt-[118px] pb-[80px] px-[22px] overflow-hidden">
      <HeroBlobs scrollProgress={scrollProgress} />

      <div className="relative z-[2] max-w-[1240px] mx-auto grid grid-cols-1 min-[941px]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-10 items-start">
        {/* Left Column: Staged Headline, Lead, and Live HUD */}
        <div>
          <SplitText
            text="Every packet finds its fastest line."
            as="h1"
            className="h1-fluid text-[#0b1320] m-0 mb-5"
            delayStart={0.12}
          />

          <motion.p
            initial={prefersReduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...UI_TRANSITION, delay: prefersReduced ? 0 : 0.24 }}
            className="max-w-[44ch] text-[#47536a] m-0 mb-[26px]"
          >
            A transit-map view of your C++ routing engine. Click two stations and watch Dijkstra or Distance Vector pick the route, hop by hop, with a train for every packet.
          </motion.p>

          {/* Dark Live Trace & Routing Table HUD */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...UI_TRANSITION, delay: prefersReduced ? 0 : 0.32 }}
            className="bg-[#0b1320] text-white rounded-[22px] p-[18px] mt-[26px] min-h-[250px] shadow-[0_20px_48px_rgba(11,19,32,0.16)]"
            aria-live="polite"
          >
            <div className="flex gap-1.5 mb-2.5" role="tablist" aria-label="HUD views">
              <button
                id="tt"
                type="button"
                role="tab"
                aria-selected={activeTab === 'trace'}
                aria-pressed={activeTab === 'trace'}
                onClick={() => setTab('trace')}
                className={`font-body font-bold text-[13px] rounded-full px-[13px] py-[5px] border cursor-pointer transition-colors min-h-[34px] ${
                  activeTab === 'trace'
                    ? 'bg-white text-[#0b1320] border-white'
                    : 'bg-transparent text-white border-white/35 hover:border-white/70'
                }`}
              >
                Live trace
              </button>
              <button
                id="tb"
                type="button"
                role="tab"
                aria-selected={activeTab === 'table'}
                aria-pressed={activeTab === 'table'}
                onClick={() => setTab('table')}
                className={`font-body font-bold text-[13px] rounded-full px-[13px] py-[5px] border cursor-pointer transition-colors min-h-[34px] ${
                  activeTab === 'table'
                    ? 'bg-white text-[#0b1320] border-white'
                    : 'bg-transparent text-white border-white/35 hover:border-white/70'
                }`}
              >
                Routing table
              </button>
            </div>

            {activeTab === 'trace' ? (
              <div id="tr" className="space-y-1.5">
                <AnimatePresence initial={false}>
                  {traceLines.map((line) => (
                    <motion.div
                      key={line.id}
                      initial={prefersReduced ? false : { opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                      className={`text-[14px] leading-[1.5] font-medium ${
                        line.tone === 'ok'
                          ? 'text-[#5af0b0]'
                          : line.tone === 'bad'
                          ? 'text-[#ff7a8d]'
                          : 'text-[#d6dcea]'
                      } [&_b]:text-white`}
                      dangerouslySetInnerHTML={{ __html: line.html }}
                    />
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <div id="tbl">
                {source === null || target === null || forwardingRows.length === 0 ? (
                  <p className="text-[14px] text-[#d6dcea] m-0">
                    Run a route first to see the forwarding table of the source router.
                  </p>
                ) : (
                  <table className="w-full border-collapse text-[14px]">
                    <thead>
                      <tr className="text-[#aeb8cc] border-b border-white/15 text-left">
                        <th className="py-1.5 px-1">To</th>
                        <th className="py-1.5 px-1">Cost</th>
                        <th className="py-1.5 px-1">Next hop</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forwardingRows.map((row) => (
                        <tr key={row.toId} className="border-b border-white/10 text-[#d6dcea]">
                          <td className="py-1.5 px-1 font-semibold text-white">{row.toName}</td>
                          <td className="py-1.5 px-1">{row.reachable ? row.cost : '∞'}</td>
                          <td className="py-1.5 px-1">{row.nextHopName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </motion.div>
        </div>

        {/* Right Column: Interactive 3D Metro Map Card */}
        <motion.div
          id="mc"
          initial={prefersReduced ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...UI_TRANSITION, delay: prefersReduced ? 0 : 0.4 }}
          className="bg-white rounded-[28px] p-4 shadow-[0_30px_70px_rgba(11,19,32,0.14)] relative"
        >
          <div className="flex justify-between items-center gap-2.5 flex-wrap mb-2">
            <span className="inline-flex border-[1.5px] border-[#0b1320] rounded-full p-[3px]" role="group" aria-label="Routing algorithm">
              <button
                id="a1"
                type="button"
                aria-pressed={algo === 'dij'}
                disabled={busy}
                onClick={() => setAlgo('dij')}
                className={`font-body font-bold text-[14px] border-0 rounded-full px-[15px] py-[7px] cursor-pointer transition-colors min-h-[38px] ${
                  algo === 'dij' ? 'bg-[#0b1320] text-white' : 'bg-transparent text-[#0b1320]'
                }`}
              >
                Dijkstra
              </button>
              <button
                id="a2"
                type="button"
                aria-pressed={algo === 'dv'}
                disabled={busy}
                onClick={() => setAlgo('dv')}
                className={`font-body font-bold text-[14px] border-0 rounded-full px-[15px] py-[7px] cursor-pointer transition-colors min-h-[38px] ${
                  algo === 'dv' ? 'bg-[#0b1320] text-white' : 'bg-transparent text-[#0b1320]'
                }`}
              >
                Distance Vector
              </button>
            </span>

            <div className="flex items-center gap-2.5">
              <span className="text-[13px] font-medium text-[#5b667c]">
                Click two stations. Click a weight to cut a link.
              </span>
              {hasWebGL && !reducedMotion && (
                <button
                  type="button"
                  onClick={() => setForce2D(!force2D)}
                  aria-pressed={!show2D}
                  aria-label={show2D ? 'Switch to 3D map view' : 'Switch to 2D SVG map view'}
                  className="inline-flex items-center gap-1 text-[12px] font-display font-extrabold px-2.5 py-1 rounded-full border border-[#0b1320]/20 bg-[#f3f5f7] text-[#0b1320] hover:bg-[#e5e9ef] cursor-pointer min-h-[30px]"
                >
                  {show2D ? <Box className="w-3.5 h-3.5" aria-hidden="true" /> : <Layers className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{show2D ? '3D' : '2D'}</span>
                </button>
              )}
            </div>
          </div>

          {show2D ? (
            <MetroSvgFallback />
          ) : (
            <Suspense fallback={<MetroSvgFallback />}>
              <MetroScene scrollProgress={scrollProgress} />
            </Suspense>
          )}

          {/* Keyboard-only & Screen-reader accessible mirror controls */}
          <AccessibleMapControls />
        </motion.div>
      </div>
    </header>
  );
}
