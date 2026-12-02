interface ScrollProgressBarProps {
  progress: number; // 0..1 driven by Lenis scroll
}

export function ScrollProgressBar({ progress }: ScrollProgressBarProps) {
  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 h-[4px] bg-[#e4002b] z-[99] pointer-events-none transition-none"
      style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }}
    />
  );
}
