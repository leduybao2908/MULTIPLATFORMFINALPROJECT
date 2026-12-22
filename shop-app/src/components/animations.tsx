import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';
import { MOTION } from '../theme';
import { useReducedMotion } from '../utils/motion';

type FadeInProps = {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
};

/** Mờ dần + trượt nhẹ khi mount; tự tắt khi người dùng bật giảm chuyển động. */
export function FadeIn({
  children,
  delay = 0,
  duration = MOTION.base,
  offset = 8,
  style,
}: FadeInProps) {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    const anim = Animated.timing(value, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [value, duration, delay, reduced]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: value,
          transform: [
            {
              translateY: value.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** FadeIn cho phần tử thứ `index` trong danh sách, giới hạn độ trễ để không bị chậm. */
export function Reveal({
  index = 0,
  step = MOTION.stagger,
  max = 8,
  children,
  style,
}: {
  index?: number;
  step?: number;
  max?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <FadeIn delay={Math.min(index, max) * step} offset={10} style={style}>
      {children}
    </FadeIn>
  );
}
