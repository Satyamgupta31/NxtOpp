import { controls, radii, radius, sizes, spacing } from './spacing';
import { fontFamilies, typography } from './typography';
import { shadows } from './shadows';

export const colors = {
  // Earthy Modern Primary Palette
  primary: '#24372D',
  primaryDark: '#19291F',
  primaryLight: '#385342',
  secondary: '#D9E7C5',
  accent: '#F08A52',
  accentDark: '#C96030',

  // Surfaces & Backgrounds
  background: '#F7F5EF',
  surface: '#FFFFFF',
  surfaceAlt: '#F0EFE8',
  surfaceMuted: '#E9E6DC',

  // Text
  textPrimary: '#252820',
  textSecondary: '#686C61',
  textMuted: '#898C82',
  onPrimary: '#FFFFFF',
  onSecondary: '#252820',
  onAccent: '#252820',

  // Borders & Overlays
  border: '#E5E3D9',
  borderStrong: '#D5D3C9',
  overlay: 'rgba(25, 41, 31, 0.45)',

  // Semantic
  success: '#287A4B',
  successSurface: '#E5F3E9',
  warning: '#A66A18',
  warningSurface: '#FFF2D9',
  danger: '#BA3F3F',
  dangerSurface: '#FBE9E7',
  info: '#386B83',
  infoSurface: '#E8F1F4',
  white: '#FFFFFF',

  // Legacy aliases preserved for un-migrated screens
  navy: '#24372D',
  navyDark: '#19291F',
  navyLight: '#385342',
  teal: '#24372D',
  tealLight: '#D9E7C5',
  cyan: '#D9E7C5',
  slate: '#686C61',
  slateLight: '#F0EFE8',
  slateDark: '#252820',
  cardBg: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  textOnNavy: '#FFFFFF',
  focus: '#385342',
  disabled: '#D5D3C9',
  saffron: '#F08A52',
  saffronLight: '#FFF2D9',
  saffronDark: '#C96030',
  saffronBorder: '#F08A52'
} as const;

export { spacing, radius, radii, sizes, controls, fontFamilies, typography, shadows };
