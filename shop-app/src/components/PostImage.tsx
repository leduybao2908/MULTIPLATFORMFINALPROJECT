import React, { useEffect, useState } from 'react';
import { Image, Pressable, View, StyleSheet } from 'react-native';
import { COLORS, RADIUS, webCursor } from '../theme';
import { useResponsive } from '../utils/responsive';

type Props = { uri: string; onPress: () => void };

export default function PostImage({ uri, onPress }: Props) {
  const { width: screenW, isTablet } = useResponsive();
  const [ratio, setRatio] = useState(4 / 3);

  useEffect(() => {
    let alive = true;
    Image.getSize(
      uri,
      (w, h) => {
        if (alive && w > 0 && h > 0) setRatio(w / h);
      },
      () => {}
    );
    return () => {
      alive = false;
    };
  }, [uri]);

  const cardInner = Math.min(screenW, 760) - (isTablet ? 40 : 24) - 32;
  const maxWidth = Math.min(cardInner, 540);
  const height = Math.min(Math.max(maxWidth / ratio, 180), 400);

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onPress}
        accessibilityRole="imagebutton"
        accessibilityLabel="Xem ảnh phóng to"
        style={({ pressed }) => [
          styles.pressable,
          webCursor,
          { maxWidth, height, opacity: pressed ? 0.92 : 1 },
        ]}
      >
        <Image source={{ uri }} style={styles.img} resizeMode="contain" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    marginTop: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  pressable: {
    width: '100%',
  },
  img: {
    width: '100%',
    height: '100%',
  },
});
