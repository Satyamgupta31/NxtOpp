export const spacing = {
  xs: 4,
  sm: 8,
  smd: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  // Exact numeric scale aliases (4, 8, 12, 16, 20, 24, 32, 40, 48, 64)
  s4: 4,
  s8: 8,
  s12: 12,
  s16: 16,
  s20: 20,
  s24: 24,
  s32: 32,
  s40: 40,
  s48: 48,
  s64: 64
} as const;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 28,
  full: 999,
  pill: 999
} as const;

// Legacy alias preserved for existing screens
export const radii = radius;

export const sizes = {
  buttonHeight: 52,
  inputHeight: 54,
  iconTouchTarget: 48,
  minTouchTarget: 48
} as const;

// Legacy alias preserved for existing screens
export const controls = sizes;
