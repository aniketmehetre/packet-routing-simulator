// Shared animation timings and motion constants (Prompt 6 & Prompt 10)

export const TIMINGS = {
  STEP_GAP_MS: 520,
  FINISH_SETTLE_MS: 150,
  PATH_DRAW_MS: 900,
  TRAIN_DURATION_MS: 1500,
  TRAIN_DELAY_MS: 300,
  DEMO_WAIT_MS: 700,
  DEMO_AUTOSTART_MS: 1400,
  RACE_DURATION_MS: 1400,
  RACE_VERDICT_MS: 1500,
  API_LIVE_FLASH_MS: 1200,
} as const;

export const UI_EASE = [0.16, 1, 0.3, 1] as const;

export const UI_TRANSITION = {
  duration: 0.2,
  ease: UI_EASE,
} as const;
