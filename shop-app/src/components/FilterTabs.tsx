import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, Pressable, Text, View, StyleSheet, LayoutChangeEvent } from 'react-native';
import { COLORS, LAYOUT, MOTION, TYPO, webCursor } from '../theme';
import { useResponsive } from '../utils/responsive';
import { useReducedMotion } from '../utils/motion';

type Tab = { key: string; label: string; count?: number; image?: string | null };

type Box = { x: number; width: number };

export default function FilterTabs({
  tabs,
  active,
  onChange,
  maxWidth = LAYOUT.maxCatalog,
}: {
  tabs: Tab[];
  active: string;
  onChange: (key: string) => void;
  maxWidth?: number;
}) {
  const { gutter } = useResponsive();
  const reduced = useReducedMotion();
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const [x] = useState(() => new Animated.Value(0));
  const [width] = useState(() => new Animated.Value(0));
  const initialized = useRef(false);

  const activeBox = boxes[active];

  // Gạch chân trượt tới tab đang chọn thay vì bật/tắt tức thời.
  useEffect(() => {
    if (!activeBox) return;
    if (!initialized.current || reduced) {
      x.setValue(activeBox.x);
      width.setValue(activeBox.width);
      initialized.current = true;
      return;
    }
    Animated.parallel([
      Animated.timing(x, {
        toValue: activeBox.x,
        duration: MOTION.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(width, {
        toValue: activeBox.width,
        duration: MOTION.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
  }, [activeBox, reduced, x, width]);

  const measure = (key: string) => (e: LayoutChangeEvent) => {
    const { x: bx, width: bw } = e.nativeEvent.layout;
    setBoxes((prev) => {
      const current = prev[key];
      if (current && Math.abs(current.x - bx) < 0.5 && Math.abs(current.width - bw) < 0.5) {
        return prev;
      }
      return { ...prev, [key]: { x: bx, width: bw } };
    });
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.inner, { maxWidth }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: gutter }]}
        >
          {tabs.map((t) => {
            const isActive = active === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => onChange(t.key)}
                onLayout={measure(t.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                style={({ hovered }: any) => [
                  styles.tab,
                  webCursor,
                  !isActive && hovered && styles.tabHover,
                ]}
              >
                <Text style={[styles.text, isActive && styles.textOn]}>{t.label}</Text>
                {t.count !== undefined && (
                  <Text style={[styles.count, isActive && styles.countOn]}>{t.count}</Text>
                )}
              </Pressable>
            );
          })}

          {!!activeBox && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.indicator,
                { left: x, width, opacity: activeBox ? 1 : 0 },
              ]}
            />
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.bg,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    flexGrow: 0,
  },
  inner: {
    width: '100%',
  },
  scrollContent: {
    paddingTop: 10,
    gap: 20,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    paddingBottom: 8,
  },
  tabHover: {
    opacity: 0.7,
  },
  text: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textMuted,
    letterSpacing: -0.1,
  },
  textOn: {
    color: COLORS.text,
    fontWeight: '700',
  },
  count: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    ...TYPO.numeric,
  },
  countOn: {
    color: COLORS.textSecondary,
  },
  indicator: {
    position: 'absolute',
    bottom: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: COLORS.text,
  },
});
