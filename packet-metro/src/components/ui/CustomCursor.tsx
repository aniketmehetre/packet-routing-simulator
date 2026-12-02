import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export function CustomCursor() {
  const prefersReduced = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (isTouch || prefersReduced) {
      setEnabled(false);
      return;
    }
    setEnabled(true);

    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
      const target = e.target as HTMLElement | null;
      const interactive = target?.closest('button, a, [data-cursor="interactive"], .st, .pill');
      setHovering(Boolean(interactive));
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [prefersReduced]);

  if (!enabled) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 left-0 pointer-events-none z-[120] rounded-full mix-blend-multiply border border-[#0b1320]/40 bg-[#ffd100]/45"
      animate={{
        x: pos.x - (hovering ? 16 : 7),
        y: pos.y - (hovering ? 16 : 7),
        width: hovering ? 32 : 14,
        height: hovering ? 32 : 14,
        opacity: pos.x < 0 ? 0 : 1,
      }}
      transition={{ type: 'spring', stiffness: 450, damping: 28, mass: 0.35 }}
    />
  );
}
