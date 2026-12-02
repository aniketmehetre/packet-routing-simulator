// Adapted from React Bits SplitText pattern using motion/react
import { motion, useReducedMotion } from 'motion/react';

interface SplitTextProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  delayStart?: number;
  inViewOnly?: boolean;
}

export function SplitText({
  text,
  as = 'h1',
  className = '',
  delayStart = 0.15,
  inViewOnly = false,
}: SplitTextProps) {
  const prefersReduced = useReducedMotion();
  const words = text.split(' ');
  const Tag = as;

  if (prefersReduced) {
    return <Tag className={className}>{text}</Tag>;
  }

  let charIndex = 0;

  return (
    <Tag className={className} style={{ perspective: '600px' }} aria-label={text}>
      {words.map((word, wIdx) => (
        <span key={wIdx} className="inline-block whitespace-nowrap mr-[0.26em] last:mr-0" aria-hidden="true">
          {[...word].map((char, cIdx) => {
            const idx = charIndex++;
            const delay = delayStart + idx * 0.028;

            const animProps = inViewOnly
              ? {
                  initial: { rotateX: -80, y: 26, opacity: 0 },
                  whileInView: { rotateX: 0, y: 0, opacity: 1 },
                  viewport: { once: true, amount: 0.4 },
                }
              : {
                  initial: { rotateX: -90, y: 36, opacity: 0 },
                  animate: { rotateX: 0, y: 0, opacity: 1 },
                };

            return (
              <motion.span
                key={cIdx}
                className="inline-block origin-bottom"
                {...animProps}
                transition={{
                  duration: 0.72,
                  delay,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                {char}
              </motion.span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}
