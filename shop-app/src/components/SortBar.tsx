import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, LAYOUT, RADIUS, webCursor } from '../theme';
import { useResponsive } from '../utils/responsive';

export type SortKey = 'default' | 'priceAsc' | 'priceDesc' | 'newest' | 'nameAsc';

const OPTIONS: { key: SortKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'default', label: 'Phổ biến', icon: 'flame-outline' },
  { key: 'priceAsc', label: 'Giá thấp', icon: 'arrow-up-outline' },
  { key: 'priceDesc', label: 'Giá cao', icon: 'arrow-down-outline' },
  { key: 'newest', label: 'Mới nhất', icon: 'time-outline' },
  { key: 'nameAsc', label: 'A → Z', icon: 'text-outline' },
];

export default function SortBar({
  value,
  onChange,
  maxWidth = LAYOUT.maxCatalog,
}: {
  value: SortKey;
  onChange: (key: SortKey) => void;
  maxWidth?: number;
}) {
  const { gutter } = useResponsive();

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ width: '100%', maxWidth, alignSelf: 'center' }}
        contentContainerStyle={[styles.content, { paddingHorizontal: gutter }]}
      >
        <Text style={styles.label}>Sắp xếp</Text>
        {OPTIONS.map((o) => {
          const active = value === o.key;
          return (
            <Pressable
              key={o.key}
              onPress={() => onChange(o.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ hovered, pressed }: any) => [
                styles.chip,
                webCursor,
                active && styles.chipOn,
                !active && hovered && styles.chipHover,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons
                name={o.icon}
                size={13}
                color={active ? COLORS.white : COLORS.textSecondary}
              />
              <Text style={[styles.chipText, active && styles.chipTextOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.surface,
    paddingBottom: 8,
  },
  content: {
    gap: 6,
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginRight: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    minHeight: 32,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipOn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipHover: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primaryBorder,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextOn: {
    color: COLORS.white,
  },
});
