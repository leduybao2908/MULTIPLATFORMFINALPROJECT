import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../theme';
import { useReducedMotion } from '../utils/motion';

function useShimmer() {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      value.setValue(0.6);
      return;
    }
    // Quét sáng qua lại thay vì nhấp nháy opacity để khung chờ bớt chói.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [value, reduced]);

  return value;
}

type BlockProps = { style?: ViewStyle | ViewStyle[] };

function Block({ style }: BlockProps) {
  const value = useShimmer();
  return (
    <View style={[styles.blockWrap, style as ViewStyle]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.shine,
          {
            opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.2, 0.8] }),
            transform: [
              {
                translateX: value.interpolate({ inputRange: [0, 1], outputRange: [-70, 70] }),
              },
            ],
          },
        ]}
      />
    </View>
  );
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

/** Hàng chờ rút gọn: avatar tròn + hai dòng chữ; dùng cho thông báo, hội thoại. */
export function SkeletonRow({ rows = 3, avatar = true }: { rows?: number; avatar?: boolean }) {
  return (
    <View style={{ gap: 2 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={styles.row}>
          {avatar && <Block style={styles.avatar} />}
          <View style={{ flex: 1, gap: 8 }}>
            <Block style={[styles.line, { width: '42%' }]} />
            <Block style={[styles.line, { width: '78%', height: 10 }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Khung chờ dạng thẻ cho đơn hàng, bài viết, nhóm nội dung. */
export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <View style={styles.cardStack}>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={styles.cardBlock}>
          <View style={styles.cardHead}>
            <Block style={styles.headDot} />
            <Block style={[styles.line, { width: '30%' }]} />
            <Block style={[styles.line, { width: '18%', marginLeft: 'auto' }]} />
          </View>
          <Block style={[styles.line, { width: '78%' }]} />
          <Block style={[styles.line, { width: '52%' }]} />
          <View style={styles.cardFoot}>
            <Block style={styles.pill} />
            <Block style={[styles.pill, { width: 110 }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Khung chờ cho màn hình thống kê: hero + dải số liệu + biểu đồ. */
export function SkeletonStat() {
  return (
    <View style={styles.cardStack}>
      <Block style={styles.statHero} />
      <Block style={styles.statMetrics} />
      <Block style={styles.statChart} />
    </View>
  );
}

export default function Skeleton(props: { style?: ViewStyle | ViewStyle[] }) {
  return <Block style={props.style} />;
}

const styles = StyleSheet.create({
  blockWrap: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  shine: {
    backgroundColor: COLORS.white,
    width: '60%',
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
  cardStack: { gap: SPACING.md },
  cardBlock: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 10,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headDot: { width: 26, height: 26, borderRadius: 13 },
  cardFoot: { flexDirection: 'row', gap: 8, marginTop: 4 },
  pill: { width: 84, height: 30, borderRadius: RADIUS.pill },
  statHero: { height: 118, borderRadius: RADIUS.xl },
  statMetrics: { height: 62, borderRadius: RADIUS.lg },
  statChart: { height: 168, borderRadius: RADIUS.lg },
});
