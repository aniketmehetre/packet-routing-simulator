import { useState } from 'react';
import { MagneticButton } from '../components/ui/MagneticButton';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { SplitText } from '../components/ui/SplitText';
import { Marquee } from '../components/ui/Marquee';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';

export function Playground() {
  const [count, setCount] = useState(42);

  return (
    <div className="min-h-screen bg-[#f3f5f7] text-[#0b1320] py-16 px-6">
      <div className="max-w-[960px] mx-auto space-y-12">
        <div className="flex items-center justify-between">
          <SplitText text="Component Playground" as="h1" className="font-display font-black text-4xl" />
          <a href="/" className="font-bold text-[#0065bd] underline">
            ← Back to Packet Metro
          </a>
        </div>

        <section className="space-y-4">
          <h2 className="font-display font-extrabold text-xl">MagneticButton &amp; AnimatedNumber</h2>
          <div className="flex items-center gap-4">
            <MagneticButton onClick={() => setCount((c) => c + 17)}>Increment Count</MagneticButton>
            <MagneticButton variant="outline" onClick={() => setCount(0)}>
              Reset
            </MagneticButton>
            <div className="font-display font-black text-4xl text-[#e4002b]">
              <AnimatedNumber value={count} />
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SpotlightCard accentColor="#e4002b">
            <h3 className="font-display font-black text-2xl m-0 mb-2">SpotlightCard (Red)</h3>
            <p className="text-[#47536a] m-0">Move your pointer across this card to reveal the radial spotlight.</p>
          </SpotlightCard>
          <SpotlightCard accentColor="#0065bd">
            <h3 className="font-display font-black text-2xl m-0 mb-2">SpotlightCard (Blue)</h3>
            <p className="text-[#47536a] m-0">Built for algorithm race lanes and OOP metrics.</p>
          </SpotlightCard>
        </section>

        <section className="space-y-4">
          <h2 className="font-display font-extrabold text-xl">Marquee Ticker</h2>
          <Marquee />
        </section>
      </div>
    </div>
  );
}
