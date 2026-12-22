import React, { useRef } from 'react';
import { Animated, Easing, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { useReducedMotion } from '../utils/motion';
import { MOTION } from '../theme';

type Props = PressableProps & {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean; hovered?: boolean }) => StyleProp<ViewStyle>);
  /** Tỉ lệ thu nhỏ khi nhấn. 0.96 cho thẻ lớn, 0.9 cho icon nhỏ. */
  scaleTo?: number;
  /** Nhấc lên khi hover (web). */
  lift?: number;
  disabled?: boolean;
};

/** Pressable có phản hồi nhấn mượt, tôn trọng prefers-reduced-motion. */
export default function PressableScale({
  children,
  style,
  scaleTo = 0.96,
  lift = 0,
  disabled,
  onPressIn,
  onPressOut,
  onHoverIn,
  onHoverOut,
  ...rest
}: Props) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const liftValue = useRef(new Animated.Value(0)).current;

  const animate = (value: Animated.Value, toValue: number) => {
    if (reduced) {
      value.setValue(toValue);
      return;
    }
    Animated.timing(value, {
      toValue,
      duration: MOTION.fast,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        animate(scale, scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animate(scale, 1);
        onPressOut?.(e);
      }}
      onHoverIn={(e: any) => {
        if (lift) animate(liftValue, -lift);
        onHoverIn?.(e);
      }}
      onHoverOut={(e: any) => {
        if (lift) animate(liftValue, 0);
        onHoverOut?.(e);
      }}
      style={(state) =>
        [
          typeof style === 'function' ? style(state as any) : style,
          { transform: [{ scale }, { translateY: liftValue }] },
        ] as StyleProp<ViewStyle>
      }
    >
      {children}
    </Pressable>
  );
}
