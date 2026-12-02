// Layered wave divider in the style of Haikei (https://haikei.app)
export function WaveDivider() {
  return (
    <div className="w-full overflow-hidden leading-none mt-[70px] -mb-[1px]" aria-hidden="true">
      <svg
        className="block w-full h-[100px]"
        viewBox="0 0 1440 100"
        preserveAspectRatio="none"
      >
        <path
          fill="#1b263b"
          opacity="0.35"
          d="M0 36C260 88 480 6 760 44S1180 86 1440 22V100H0Z"
        />
        <path
          fill="#0b1320"
          d="M0 50C200 100 420 0 700 45S1100 95 1440 30V100H0Z"
        />
      </svg>
    </div>
  );
}
