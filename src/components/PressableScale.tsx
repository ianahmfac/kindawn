import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
};

/** Press feedback: 0.98 scale and slight tonal dim, no bounce or looping motion. */
export function pressableFeedbackStyle(pressed: boolean, disabled?: boolean | null) {
  return pressed && !disabled ? { opacity: 0.92, transform: [{ scale: 0.98 }] } : null;
}

export function PressableScale({
  children,
  style,
  pressedStyle,
  disabled,
  ...rest
}: PressableScaleProps) {
  return (
    <Pressable
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        style,
        pressableFeedbackStyle(pressed, disabled),
        pressed && !disabled ? pressedStyle : null,
      ]}
    >
      {children}
    </Pressable>
  );
}
