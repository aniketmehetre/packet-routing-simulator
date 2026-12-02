import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { WaveDivider } from '../assets/WaveDivider';
import { SplitText } from '../components/ui/SplitText';
import { OOP_BOXES, OOP_LINKS, OOP_PILLARS, type OopClassBox, type PillarKey } from '../data/network';
import { UI_TRANSITION } from '../lib/constants';

function clipPoint(box: OopClassBox, dx: number, dy: number): [number, number] {
  const safeDx = dx || 1e-9;
  const safeDy = dy || 1e-9;
  const t = Math.min(box.width / 2 / Math.abs(safeDx), 24 / Math.abs(safeDy));
  return [box.x + dx * t, box.y + dy * t];
}

export function Blueprint() {
  const prefersReduced = useReducedMotion();
  const [activePillar, setActivePillar] = useState<PillarKey | 'all'>('all');

  const pillarOptions: Array<{ key: PillarKey | 'all'; label: string }> = [
    { key: 'all', label: 'All' },
    ...Object.entries(OOP_PILLARS).map(([k, val]) => ({
      key: k as PillarKey,
      label: val.title,
    })),
  ];

  const activeExplanation =
    activePillar === 'all'
      ? {
          title: 'All five pillars',
          description: 'Choose a pillar to highlight the classes and relationships that demonstrate it.',
        }
      : OOP_PILLARS[activePillar];

  return (
    <>
      <WaveDivider />
      <section id="oop" className="bg-[#0b1320] text-white pb-[90px] relative">
        <div className="max-w-[1240px] mx-auto pt-10 pb-5 px-[22px]">
          <SplitText
            text="The OOP blueprint, alive."
            as="h2"
            className="h2-fluid text-white m-0 mb-3"
            delayStart={0.05}
            inViewOnly
          />
          <p className="text-[#aeb8cc] max-w-[56ch] m-0 mb-[34px]">
            Pick a pillar. The class diagram lights up exactly where your code uses it, which is the viva answer in one picture.
          </p>

          {/* Accessible radiogroup for OOP pillar filtering */}
          <div className="flex gap-2 flex-wrap mb-[22px]" role="radiogroup" aria-label="OOP pillars">
            {pillarOptions.map((opt) => {
              const selected = activePillar === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setActivePillar(opt.key)}
                  className={`font-body font-bold text-[14px] rounded-full px-[18px] py-[9px] border-[1.5px] cursor-pointer transition-colors min-h-[42px] ${
                    selected
                      ? 'bg-[#ffd100] border-[#ffd100] text-[#0b1320]'
                      : 'bg-transparent border-white text-white hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 min-[941px]:grid-cols-[minmax(0,1fr)_320px] gap-[26px] items-start">
            {/* Crisp SVG Class Diagram */}
            <svg
              id="bp"
              viewBox="0 0 800 420"
              role="img"
              aria-label="OOP Class Diagram with 8 classes"
              className="w-full bg-white/5 rounded-[22px] border border-white/18 select-none"
            >
              <defs>
                <marker id="tri" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto">
                  <path d="M1 1L13 7L1 13Z" fill="#0b1320" stroke="#ffd100" strokeWidth="1.5" />
                </marker>
                <marker id="dia" markerWidth="16" markerHeight="12" refX="14" refY="6" orient="auto">
                  <path d="M1 6L7 1L14 6L7 11Z" fill="#ffd100" />
                </marker>
                <marker id="ar" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
                  <path d="M1 1L9 5L1 9" fill="none" stroke="#ffd100" strokeWidth="2" />
                </marker>
              </defs>

              {/* UML Links with draw-in animation */}
              {OOP_LINKS.map((link, idx) => {
                const a = OOP_BOXES[link.from];
                const b = OOP_BOXES[link.to];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const [x1, y1] = clipPoint(a, dx, dy);
                const [x2, y2] = clipPoint(b, -dx, -dy);
                const len = Math.ceil(Math.hypot(x2 - x1, y2 - y1));

                const isHighlighted = activePillar !== 'all' && link.pillar === activePillar;
                const isDimmed = activePillar !== 'all' && link.pillar !== activePillar;

                return (
                  <motion.line
                    key={idx}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    fill="none"
                    strokeDasharray={len}
                    markerEnd={`url(#${link.marker})`}
                    initial={prefersReduced ? false : { strokeDashoffset: len }}
                    whileInView={{ strokeDashoffset: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    animate={{
                      opacity: isDimmed ? 0.18 : 1,
                      stroke: isHighlighted ? '#ffd100' : '#8d9ab3',
                      strokeWidth: isHighlighted ? 4.5 : 2.5,
                    }}
                    transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  />
                );
              })}

              {/* 8 Class Boxes */}
              {OOP_BOXES.map((box) => {
                const isHighlighted = activePillar !== 'all' && box.pillars.includes(activePillar);
                const isDimmed = activePillar !== 'all' && !box.pillars.includes(activePillar);

                return (
                  <motion.g
                    key={box.id}
                    animate={{ opacity: isDimmed ? 0.18 : 1 }}
                    whileHover={prefersReduced ? undefined : { y: -3 }}
                    transition={{ duration: 0.22 }}
                    className="cursor-default"
                  >
                    <rect
                      x={box.x - box.width / 2}
                      y={box.y - 24}
                      width={box.width}
                      height="48"
                      rx="10"
                      fill="#16233a"
                      stroke={isHighlighted ? '#ffd100' : '#6f7d99'}
                      strokeWidth={isHighlighted ? 4 : 2}
                    />
                    <text
                      x={box.x}
                      y={box.y - 3}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontFamily="var(--font-display)"
                      fontWeight="800"
                      fontSize="14"
                      fontStyle={box.isAbstract ? 'italic' : 'normal'}
                    >
                      {box.name}
                    </text>
                    <text
                      x={box.x}
                      y={box.y + 14}
                      textAnchor="middle"
                      fill="#aeb8cc"
                      fontFamily="var(--font-body)"
                      fontWeight="500"
                      fontSize="11"
                    >
                      {box.subtitle}
                    </text>
                  </motion.g>
                );
              })}
            </svg>

            {/* Right Viva Explanation Card */}
            <div className="bg-white/8 rounded-[20px] p-5 min-h-[200px] text-[#dfe5f2] border border-white/10">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePillar}
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                  transition={UI_TRANSITION}
                >
                  <b className="text-[#ffd100] font-display font-extrabold text-[18px] block mb-2">
                    {activeExplanation.title}
                  </b>
                  <p className="m-0 text-[16px] leading-relaxed text-[#dfe5f2]">
                    {activeExplanation.description}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
