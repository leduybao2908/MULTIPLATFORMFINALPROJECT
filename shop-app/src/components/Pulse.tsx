import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';
import { useReducedMotion } from '../utils/motion';

type Props = {
  /** Khi giá trị này đổi, nội dung phóng nhẹ rồi trở lại. */
  trigger: string | number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scale?: number;
};

/** Phản hồi ngắn cho số liệu thay đổi (số lượng, badge) mà không che nội dung. */
export default function Pulse({ trigger, children, style, scale = 1.18 }: Props) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(1));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) return;
    value.setValue(scale);
    Animated.timing(value, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [trigger, scale, value, reduced]);

  return (
    <Animated.View style={[style, { transform: [{ scale: value }] }]}>{children}</Animated.View>
  );
}
