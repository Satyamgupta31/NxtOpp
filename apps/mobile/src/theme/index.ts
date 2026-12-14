import { colors } from './colors';
import { controls, radii, radius, sizes, spacing } from './spacing';
import { fontFamilies, typography } from './typography';
import { shadows } from './shadows';

export const theme = {
  colors,
  spacing,
  radius,
  radii,
  sizes,
  controls,
  fontFamilies,
  typography,
  shadows
} as const;

export { colors, spacing, radius, radii, sizes, controls, fontFamilies, typography, shadows };
export type { TypographyVariant } from './typography';
export type { ShadowLevel } from './shadows';
