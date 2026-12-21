import React from 'react';
import { ScrollView, Pressable, Text, View, StyleSheet } from 'react-native';
import { COLORS, LAYOUT, TYPO, webCursor } from '../theme';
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
                  styles.tab,
                  webCursor,
                  isActive && styles.tabOn,
                  !isActive && hovered && styles.tabHover,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={[styles.text, isActive && styles.textOn]}>{t.label}</Text>
                {t.count !== undefined && (
                  <Text style={[styles.count, isActive && styles.countOn]}>{t.count}</Text>
                )}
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
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabOn: {
    borderBottomColor: COLORS.text,
  },
  tabHover: {
    borderBottomColor: COLORS.borderStrong,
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
});
