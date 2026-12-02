// Adapted from Motion Primitives AnimatedNumber pattern
import { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  className?: string;
}

export function AnimatedNumber({ value, duration = 1.2, className = '' }: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    const controls = animate(display, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });

    return () => controls.stop();
    // Intentionally animate from current rendered value whenever target value changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, prefersReduced, duration]);

  return <span className={className}>{display}</span>;
}
