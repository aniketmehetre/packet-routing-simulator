// Glassmorphic pill navigation inspired by Skiper UI & packet_metro_concept.html
import { RotateCcw } from 'lucide-react';
import { MagneticButton } from './MagneticButton';
import { useMetro } from '../../store/useMetro';

export function Navbar() {
  const replayDemo = useMetro((s) => s.replayDemo);
  const busy = useMetro((s) => s.busy);

  return (
    <nav
      aria-label="Primary"
      className="fixed top-[calc(14px+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-50 flex items-center gap-[22px] py-[9px] pr-[10px] pl-[20px] rounded-full bg-white/75 backdrop-blur-[14px] border border-[#0b1320]/12 font-body font-semibold text-[15px] whitespace-nowrap shadow-[0_12px_32px_rgba(11,19,32,0.08)]"
    >
      <a href="#map" className="font-display font-black text-[16px] tracking-[-0.02em] text-[#0b1320] no-underline">
        Packet Metro
      </a>

      <div className="hidden min-[941px]:flex items-center gap-[22px]">
        <a href="#map" className="text-[#0b1320] no-underline hover:text-[#0065bd] transition-colors">
          Map
        </a>
        <a href="#race" className="text-[#0b1320] no-underline hover:text-[#0065bd] transition-colors">
          Race
        </a>
        <a href="#oop" className="text-[#0b1320] no-underline hover:text-[#0065bd] transition-colors">
          Blueprint
        </a>
        <a href="#journal" className="text-[#0b1320] no-underline hover:text-[#0065bd] transition-colors">
          Journal
        </a>
      </div>

      <MagneticButton
        id="again"
        onClick={replayDemo}
        disabled={busy}
        className="py-[10px] px-[18px] text-[14px] disabled:opacity-60"
        aria-label="Replay demo route from Gateway to Endpoint_B"
      >
        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Replay demo</span>
      </MagneticButton>
    </nav>
  );
}
