// Adapted from Motion Primitives InfiniteSlider & Packet Metro concept marquee
import { MARQUEE_TERMS } from '../../data/network';
import { useMetro } from '../../store/useMetro';

export function Marquee() {
  const reducedMotion = useMetro((s) => s.reducedMotion);
  const items = [...MARQUEE_TERMS, ...MARQUEE_TERMS, ...MARQUEE_TERMS];

  return (
    <div
      aria-hidden="true"
      className="bg-[#ffd100] text-[#0b1320] overflow-hidden whitespace-nowrap py-4 font-display font-black text-[clamp(20px,3vw,30px)] tracking-[-0.03em] -rotate-[1.2deg] -mx-2.5 relative z-[5] select-none border-y-2 border-[#0b1320]/10"
    >
      <div className={`marquee-track ${reducedMotion ? 'paused' : ''}`}>
        {items.map((term, idx) => (
          <span key={idx} className="mx-6 inline-block">
            {term} ●
          </span>
        ))}
      </div>
    </div>
  );
}
