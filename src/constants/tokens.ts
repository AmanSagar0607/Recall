// Recall design tokens. Colours here mirror the CSS variables in src/global.css; use these
// only where a raw value is needed (gradients, SVG, native props), otherwise use class names.

export const heroGradient = {
  light: ['#5967E2', '#3B46B5'],
  dark: ['#323A9C', '#1C2160'],
} as const;

export const glass = { light: 'rgba(251,250,248,0.76)', dark: 'rgba(26,26,24,0.74)' } as const;
export const scrim = { light: 'rgba(24,20,12,0.36)', dark: 'rgba(0,0,0,0.55)' } as const;

export const accentText = { light: '#4A56D1', dark: '#9CA5FF' } as const;
export const accentSoft = { light: 'rgba(74,86,209,0.10)', dark: 'rgba(156,165,255,0.13)' } as const;

export const motion = {
  pressScale: 0.97,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  ring: 1200,
  bar: 900,
  sheet: 500,
  stagger: 55,
} as const;

export const size = { touch: 44, button: 56, optionMin: 68 } as const;
