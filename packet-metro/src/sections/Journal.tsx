import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { RefreshCw } from 'lucide-react';
import { SplitText } from '../components/ui/SplitText';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { STATION_NAMES } from '../data/network';
import { useMetro } from '../store/useMetro';
import { UI_TRANSITION } from '../lib/constants';

export function Journal() {
  const prefersReduced = useReducedMotion();
  const journal = useMetro((s) => s.journal);
  const retryPacket = useMetro((s) => s.retryPacket);

  const deliveredCount = journal.filter((x) => x.st === 'ok').length;
  const failedCount = journal.length - deliveredCount;

  return (
    <motion.section
      id="journal"
      initial={prefersReduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={UI_TRANSITION}
      className="max-w-[1240px] mx-auto pt-[100px] pb-[110px] px-[22px]"
    >
      <SplitText
        text="Packet journal."
        as="h2"
        className="h2-fluid text-[#0b1320] m-0 mb-3"
        delayStart={0.05}
        inViewOnly
      />
      <p className="text-[#47536a] max-w-[56ch] m-0 mb-[34px]">
        Every train you send on the map lands here as a packet record, just like your simulator’s transfer history. Failed packets can be retried once the network is healed.
      </p>

      {/* Sent / Delivered / Failed Summary Counters */}
      <div className="flex gap-[34px] flex-wrap mb-[22px]">
        <div className="font-semibold text-[14px] text-[#47536a]">
          <b className="block font-display font-black text-[44px] leading-none text-[#0b1320] tracking-[-0.03em]">
            <AnimatedNumber value={journal.length} />
          </b>
          sent
        </div>
        <div className="font-semibold text-[14px] text-[#47536a]">
          <b className="block font-display font-black text-[44px] leading-none text-[#00a651] tracking-[-0.03em]">
            <AnimatedNumber value={deliveredCount} />
          </b>
          delivered
        </div>
        <div className="font-semibold text-[14px] text-[#47536a]">
          <b className="block font-display font-black text-[44px] leading-none text-[#e4002b] tracking-[-0.03em]">
            <AnimatedNumber value={failedCount} />
          </b>
          failed
        </div>
      </div>

      {/* Responsive Horizontal-Scroll Packet Table */}
      <div className="overflow-x-auto rounded-[22px] shadow-[0_14px_36px_rgba(11,19,32,0.06)]">
        <table className="w-full border-collapse bg-white font-medium text-[15px] min-w-[600px]">
          <thead>
            <tr className="bg-[#0b1320] text-white text-left text-[13px] font-bold">
              <th className="py-3.5 px-4">Packet</th>
              <th className="py-3.5 px-4">Route</th>
              <th className="py-3.5 px-4">Cost</th>
              <th className="py-3.5 px-4">Hops</th>
              <th className="py-3.5 px-4">Status</th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {journal.map((entry, idx) => (
                <motion.tr
                  key={entry.id}
                  layout={!prefersReduced}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    backgroundColor: entry.flash ? '#e7f9ef' : '#ffffff',
                  }}
                  transition={{ duration: 0.35 }}
                  className="border-b border-[#e8ebef] last:border-b-0"
                >
                  <td className="py-3.5 px-4 font-display font-extrabold text-[#0b1320]">{entry.id}</td>
                  <td className="py-3.5 px-4 text-[#0b1320]">
                    {entry.path
                      ? entry.path.map((i) => STATION_NAMES[i]).join(' → ')
                      : `${STATION_NAMES[entry.s]} → ${STATION_NAMES[entry.t]}`}
                  </td>
                  <td className="py-3.5 px-4 text-[#0b1320]">{entry.cost ?? '–'}</td>
                  <td className="py-3.5 px-4 text-[#0b1320]">{entry.path ? entry.path.length - 1 : '–'}</td>
                  <td className="py-3.5 px-4">
                    {entry.st === 'ok' ? (
                      <span className="inline-block font-extrabold text-[12px] px-[11px] py-1 rounded-full bg-[#00a651] text-white">
                        Delivered
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <span className="inline-block font-extrabold text-[12px] px-[11px] py-1 rounded-full bg-[#e4002b] text-white">
                          Dropped
                        </span>
                        <button
                          type="button"
                          onClick={() => void retryPacket(idx)}
                          className="inline-flex items-center gap-1 font-bold text-[13px] border-[1.5px] border-[#0b1320] bg-transparent text-[#0b1320] rounded-full px-[13px] py-[5px] cursor-pointer hover:bg-[#0b1320] hover:text-white transition-colors min-h-[34px]"
                        >
                          <RefreshCw className="w-3 h-3" aria-hidden="true" />
                          <span>Retry</span>
                        </button>
                      </span>
                    )}
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    </motion.section>
  );
}
