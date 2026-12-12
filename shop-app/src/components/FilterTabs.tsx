import React from 'react';
import { ScrollView, Pressable, Text, View, Image, StyleSheet } from 'react-native';
import { COLORS, LAYOUT, RADIUS, webCursor } from '../theme';
import { useResponsive } from '../utils/responsive';

type Tab = { key: string; label: string; count?: number; image?: string | null };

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
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                style={({ hovered, pressed }: any) => [
                  styles.chip,
                  webCursor,
                  !t.image && styles.chipTextOnly,
                  isActive && styles.chipOn,
                  !isActive && hovered && styles.chipHover,
                  pressed && { opacity: 0.85 },
                ]}
              >
                {t.image ? (
                  <Image source={{ uri: t.image }} style={styles.thumb} resizeMode="cover" />
                ) : null}
                <Text style={[styles.text, isActive && styles.textOn]}>
                  {t.label}
                  {t.count !== undefined ? ` (${t.count})` : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    flexGrow: 0,
  },
  inner: {
    width: '100%',
  },
  scrollContent: {
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 6,
    paddingRight: 13,
    minHeight: 38,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipTextOnly: {
    paddingLeft: 13,
  },
  chipOn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipHover: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primaryBorder,
  },
  thumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.border,
  },
  text: {
    color: COLORS.textSecondary,
    fontWeight: '600',
    fontSize: 13,
  },
  textOn: {
    color: COLORS.white,
  },
});
