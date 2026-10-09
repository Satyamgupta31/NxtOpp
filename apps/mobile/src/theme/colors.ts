export const colors = {
  navy: '#0A192F',
  navyDark: '#07101E',
  navyLight: '#172A45',
  teal: '#00D1B2',
  tealLight: '#E6FAF7',
  cyan: '#00F0FF',
  slate: '#64748B',
  slateLight: '#F1F5F9',
  slateDark: '#334155',
  cardBg: '#FFFFFF',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  textOnNavy: '#E2E8F0',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  focus: '#5EEAD4',
  disabled: '#CBD5E1',
  success: '#10B981',
  successSurface: '#ECFDF5',
  warning: '#F59E0B',
  warningSurface: '#FFFBEB',
  danger: '#EF4444',
  dangerSurface: '#FFF1F2',
  info: '#3B82F6',
  infoSurface: '#EFF6FF',
  white: '#FFFFFF'
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48
} as const;

export const radii = {
  sm: 6,
  md: 8,
  lg: 12,
  pill: 999
} as const;

export const typography = {
  screenTitle: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700' as const },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700' as const },
  body: { fontSize: 14, lineHeight: 21, fontWeight: '400' as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '700' as const },
  helper: { fontSize: 12, lineHeight: 17, fontWeight: '400' as const },
  badge: { fontSize: 11, lineHeight: 15, fontWeight: '700' as const }
} as const;

export const controls = {
  minTouchTarget: 44,
  inputHeight: 48,
  buttonHeight: 48
} as const;

