import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { colors, typography, TypographyVariant } from '../../theme';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: keyof typeof colors | string;
  align?: TextStyle['textAlign'];
}

export const AppText: React.FC<AppTextProps> = ({
  variant = 'body',
  color = 'textPrimary',
  align,
  style,
  children,
  ...props
}) => {
  const resolvedColor =
    typeof color === 'string' && color in colors
      ? colors[color as keyof typeof colors]
      : color;

  return (
    <Text
      {...props}
      style={[
        typography[variant],
        { color: resolvedColor },
        align ? { textAlign: align } : undefined,
        style
      ]}
    >
      {children}
    </Text>
  );
};
