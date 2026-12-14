export const fontFamilies = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semiBold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold'
} as const;

export const typography = {
  display: {
    fontSize: 32,
    lineHeight: 40,
    fontFamily: fontFamilies.bold,
    fontWeight: '700' as const
  },
  h1: {
    fontSize: 28,
    lineHeight: 36,
    fontFamily: fontFamilies.bold,
    fontWeight: '700' as const
  },
  h2: {
    fontSize: 24,
    lineHeight: 32,
    fontFamily: fontFamilies.bold,
    fontWeight: '700' as const
  },
  h3: {
    fontSize: 20,
    lineHeight: 28,
    fontFamily: fontFamilies.bold,
    fontWeight: '700' as const
  },
  h4: {
    fontSize: 18,
    lineHeight: 26,
    fontFamily: fontFamilies.semiBold,
    fontWeight: '600' as const
  },
  bodyLarge: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fontFamilies.regular,
    fontWeight: '400' as const
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: fontFamilies.regular,
    fontWeight: '400' as const
  },
  bodySmall: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: fontFamilies.regular,
    fontWeight: '400' as const
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fontFamilies.semiBold,
    fontWeight: '600' as const
  },
  button: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fontFamilies.bold,
    fontWeight: '700' as const
  },
  caption: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: fontFamilies.medium,
    fontWeight: '500' as const
  },

  // Legacy aliases preserved for un-migrated screens
  screenTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontFamily: fontFamilies.bold,
    fontWeight: '700' as const
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontFamily: fontFamilies.semiBold,
    fontWeight: '600' as const
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fontFamilies.semiBold,
    fontWeight: '600' as const
  },
  helper: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: fontFamilies.regular,
    fontWeight: '400' as const
  },
  badge: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: fontFamilies.medium,
    fontWeight: '500' as const
  }
} as const;

export type TypographyVariant = keyof typeof typography;
