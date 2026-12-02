// Adapted from React Bits Magnet pattern (MIT-style custom implementation using motion/react)
import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'solid' | 'outline';
  strength?: number;
  children: React.ReactNode;
}

export function MagneticButton({
  variant = 'solid',
  strength = 0.28,
  className = '',
  children,
  onClick,
  ...rest
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const prefersReduced = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReduced || e.pointerType === 'touch' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) * strength;
    const y = (e.clientY - rect.top - rect.height / 2) * (strength * 1.3);
    setOffset({ x, y });
  };

  const handlePointerLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  const baseStyles =
    variant === 'solid'
      ? 'bg-[#0b1320] text-white border-0 hover:bg-[#172338]'
      : 'bg-transparent text-[#0b1320] border-[1.5px] border-[#0b1320] hover:bg-[#0b1320]/5';

  return (
    <motion.button
      ref={ref}
      type="button"
      data-cursor="interactive"
      animate={{ x: offset.x, y: offset.y }}
      transition={{ type: 'spring', stiffness: 320, damping: 22, mass: 0.5 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 font-body font-extrabold text-[15px] rounded-full px-[22px] py-[12px] cursor-pointer transition-colors min-h-[44px] ${baseStyles} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}
