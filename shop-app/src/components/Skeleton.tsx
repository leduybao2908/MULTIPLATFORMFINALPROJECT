import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../theme';

function useShimmer() {
  const [value] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, {
          toValue: 1,
          duration: 820,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(value, {
          toValue: 0.5,
          duration: 820,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return value;
}

function Block({ style }: { style?: ViewStyle | ViewStyle[] }) {
  const opacity = useShimmer();
  return <Animated.View style={[styles.block, style, { opacity }]} />;
}

export function SkeletonGrid({
  columns,
  cardW,
  gutter,
}: {
  columns: number;
  cardW: number;
  gutter: number;
}) {
  return (
    <View style={[styles.grid, { paddingHorizontal: gutter }]}>
      {Array.from({ length: columns * 2 }).map((_, i) => (
        <View key={i} style={[styles.card, { width: cardW }]}>
          <Block style={styles.thumb} />
          <View style={styles.body}>
            <Block style={styles.line} />
            <Block style={[styles.line, { width: '58%' }]} />
            <Block style={[styles.line, { width: '36%', marginTop: 9, height: 14 }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={styles.row}>
          <Block style={styles.avatar} />
          <View style={{ flex: 1, gap: 8 }}>
            <Block style={[styles.line, { width: '48%' }]} />
            <Block style={[styles.line, { width: '82%', height: 10 }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function Skeleton(props: { style?: ViewStyle | ViewStyle[] }) {
  const opacity = useShimmer();
  return <Animated.View style={[styles.block, props.style, { opacity }]} />;
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  thumb: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 0,
  },
  body: { padding: SPACING.md, gap: 8 },
  line: { height: 11, borderRadius: 6 },
  list: { padding: SPACING.lg, gap: 2 },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  avatar: { width: 40, height: 40, borderRadius: 20 },
});
