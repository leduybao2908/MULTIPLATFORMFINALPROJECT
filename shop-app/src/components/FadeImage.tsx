import React, { useEffect, useRef, useState } from 'react';
import { Animated, ImageStyle, StyleSheet, View, ViewStyle } from 'react-native';
import { COLORS } from '../theme';
import { useReducedMotion } from '../utils/motion';

type Props = {
  uri: string;
  style?: ViewStyle | ImageStyle;
  resizeMode?: 'cover' | 'contain';
};

/** Ảnh nền trung tính rồi mờ dần khi tải xong, tránh nháy trắng. */
export default function FadeImage({ uri, style, resizeMode = 'cover' }: Props) {
  const reduced = useReducedMotion();
  const [loaded, setLoaded] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!loaded) return;
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    const anim = Animated.timing(opacity, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [loaded, opacity, reduced]);

  return (
    <View style={[styles.wrap, style as ViewStyle]}>
      <Animated.Image
        source={{ uri }}
        resizeMode={resizeMode}
        onLoad={() => setLoaded(true)}
        style={[StyleSheet.absoluteFill, { opacity }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
});
