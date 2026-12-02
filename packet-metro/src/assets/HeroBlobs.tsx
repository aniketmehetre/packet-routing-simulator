// Organic SVG blobs exported in the style of Haikei (https://haikei.app)
import { motion, useReducedMotion } from 'motion/react';

interface HeroBlobsProps {
  scrollProgress: number; // Fades blobs smoothly on scroll
}

export function HeroBlobs({ scrollProgress }: HeroBlobsProps) {
  const prefersReduced = useReducedMotion();
  const fade = Math.max(0.15, 0.72 - scrollProgress * 1.4);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      style={{ opacity: fade }}
    >
      {/* Top-left Coral Red Haikei Blob */}
      <motion.svg
        viewBox="0 0 600 600"
        className="absolute -left-[140px] -top-[120px] w-[520px] h-[520px] blur-[68px]"
        animate={prefersReduced ? undefined : { x: [0, 80, 0], y: [0, 55, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          fill="#ffc9d2"
          d="M428.5,332.5Q388,415,297,438.5Q206,462,139.5,394Q73,326,104.5,227.5Q136,129,233.5,95.5Q331,62,400,156Q469,250,428.5,332.5Z"
        />
      </motion.svg>

      {/* Right Sky Blue Haikei Blob */}
      <motion.svg
        viewBox="0 0 600 600"
        className="absolute -right-[120px] top-[18%] w-[490px] h-[490px] blur-[68px]"
        animate={prefersReduced ? undefined : { x: [0, -70, 0], y: [0, 65, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          fill="#bddcff"
          d="M446.5,317.5Q416,385,342,415.5Q268,446,192.5,412Q117,378,108,295.5Q99,213,167,151Q235,89,325.5,112Q416,135,446.5,226Q477,317,446.5,317.5Z"
        />
      </motion.svg>

      {/* Bottom Mint Green Haikei Blob */}
      <motion.svg
        viewBox="0 0 600 600"
        className="absolute left-[28%] -bottom-[170px] w-[420px] h-[420px] blur-[68px]"
        animate={prefersReduced ? undefined : { x: [0, 65, 0], y: [0, -60, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          fill="#c5f1d6"
          d="M430,322.5Q408,395,330.5,421Q253,447,178,412Q103,377,94.5,291.5Q86,206,158.5,147Q231,88,318,113.5Q405,139,428.5,230.5Q452,322,430,322.5Z"
        />
      </motion.svg>
    </div>
  );
}
