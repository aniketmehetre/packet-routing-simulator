import { Suspense, lazy, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Play } from 'lucide-react';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { SplitText } from '../components/ui/SplitText';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { MagneticButton } from '../components/ui/MagneticButton';
import { apiClient } from '../api';
import { STATION_NAMES } from '../data/network';
import { TIMINGS, UI_TRANSITION } from '../lib/constants';
import { useMetro } from '../store/useMetro';

const RaceScene = lazy(() => import('../components/scene/RaceScene'));

export function Race() {
  const prefersReduced = useReducedMotion();
  const cutEdges = useMetro((s) => s.cutEdges);

  const [dijSteps, setDijSteps] = useState(0);
  const [dvSteps, setDvSteps] = useState(0);
  const [maxSteps, setMaxSteps] = useState(1);
  const [racing, setRacing] = useState(false);
  const [verdict, setVerdict] = useState<{
    cost: number;
    pathNames: string;
    match: boolean;
  } | null>(null);

  const startRace = async () => {
    if (racing) return;
    setRacing(true);
    setVerdict(null);
    setDijSteps(0);
    setDvSteps(0);

    const res = await apiClient.compare(0, 6, cutEdges);
    const dLen = res.dijkstra.steps.length;
    const dvLen = res.distanceVector.steps.length;
    const mx = Math.max(1, dLen, dvLen);

    setMaxSteps(mx);
    setDijSteps(dLen);
    setDvSteps(dvLen);

    const revealDelay = prefersReduced ? 0 : TIMINGS.RACE_VERDICT_MS;
    window.setTimeout(() => {
      setVerdict({
        cost: res.dijkstra.cost,
        pathNames: res.dijkstra.path.map((i) => STATION_NAMES[i]).join(' → '),
        match: res.optimalMatch,
      });
      setRacing(false);
    }, revealDelay);
  };

  const dijRatio = maxSteps > 0 ? dijSteps / maxSteps : 0;
  const dvRatio = maxSteps > 0 ? dvSteps / maxSteps : 0;

  return (
    <motion.section
      id="race"
      initial={prefersReduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={UI_TRANSITION}
      className="max-w-[1240px] mx-auto pt-[100px] pb-[20px] px-[22px]"
    >
      <SplitText
        text="Two algorithms, one network."
        as="h2"
        className="h2-fluid text-[#0b1320] m-0 mb-3"
        delayStart={0.05}
        inViewOnly
      />
      <p className="text-[#47536a] max-w-[56ch] m-0 mb-[34px]">
        Same source, same destination, same costs. The difference is how each engine gets there: Dijkstra extracts one router at a time, Distance Vector trades vectors with its neighbours until everything settles.
      </p>

      <div className="grid grid-cols-1 min-[941px]:grid-cols-2 gap-5">
        <SpotlightCard accentColor="#e4002b">
          <h3 className="font-display font-black text-[28px] tracking-[-0.03em] m-0 text-[#0b1320]">
            Dijkstra
          </h3>
          <div className="my-2 mb-3.5 flex flex-wrap gap-1.5">
            <span className="inline-block font-body font-bold text-[13px] px-3 py-1 rounded-full bg-[#f3f5f7] text-[#0b1320]">
              Link-State
            </span>
            <span className="inline-block font-body font-bold text-[13px] px-3 py-1 rounded-full bg-[#f3f5f7] text-[#0b1320]">
              O((V + E) log V)
            </span>
          </div>
          <div className="h-4 bg-[#f3f5f7] rounded-[9px] overflow-hidden mt-1.5 mb-3.5">
            <motion.div
              className="h-full bg-[#e4002b] rounded-[9px]"
              animate={{ width: `${dijRatio * 100}%` }}
              transition={{ duration: prefersReduced ? 0 : 1.2, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <div className="font-display font-black text-[54px] leading-none tracking-[-0.04em] text-[#e4002b]">
            <AnimatedNumber value={dijSteps} />
          </div>
          <p className="mt-1.5 mb-0 text-[#47536a] text-[15px]">
            router extractions from the priority queue
          </p>
        </SpotlightCard>

        <SpotlightCard accentColor="#0065bd">
          <h3 className="font-display font-black text-[28px] tracking-[-0.03em] m-0 text-[#0b1320]">
            Distance Vector
          </h3>
          <div className="my-2 mb-3.5 flex flex-wrap gap-1.5">
            <span className="inline-block font-body font-bold text-[13px] px-3 py-1 rounded-full bg-[#f3f5f7] text-[#0b1320]">
              Bellman-Ford
            </span>
            <span className="inline-block font-body font-bold text-[13px] px-3 py-1 rounded-full bg-[#f3f5f7] text-[#0b1320]">
              O(V · E)
            </span>
          </div>
          <div className="h-4 bg-[#f3f5f7] rounded-[9px] overflow-hidden mt-1.5 mb-3.5">
            <motion.div
              className="h-full bg-[#0065bd] rounded-[9px]"
              animate={{ width: `${dvRatio * 100}%` }}
              transition={{ duration: prefersReduced ? 0 : 1.2, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <div className="font-display font-black text-[54px] leading-none tracking-[-0.04em] text-[#0065bd]">
            <AnimatedNumber value={dvSteps} />
          </div>
          <p className="mt-1.5 mb-0 text-[#47536a] text-[15px]">
            rounds of neighbour exchange until convergence
          </p>
        </SpotlightCard>
      </div>

      {/* Compact 3D Two-Track Race Canvas */}
      <Suspense fallback={null}>
        <RaceScene dijkstraProgress={dijRatio} dvProgress={dvRatio} />
      </Suspense>

      <div className="font-display font-extrabold text-[18px] text-[#0b1320] min-h-[28px]" id="vd" aria-live="polite">
        {verdict ? (
          <span>
            Same answer from both engines: cost{' '}
            <span className="text-[#00a651]">
              {verdict.cost === Infinity ? '∞ (unreachable)' : verdict.cost}
            </span>{' '}
            {verdict.pathNames ? `via ${verdict.pathNames}. ` : ''}
            {verdict.match ? 'Optimality verified ✓' : 'Mismatch!'}
          </span>
        ) : (
          'Gateway → Endpoint_B'
        )}
      </div>

      <MagneticButton
        id="rb"
        onClick={() => void startRace()}
        disabled={racing}
        className="mt-3.5"
      >
        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
        <span>{racing ? 'Racing…' : 'Start the race'}</span>
      </MagneticButton>
    </motion.section>
  );
}
