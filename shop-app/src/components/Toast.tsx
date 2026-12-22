import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO } from '../theme';
import { useReducedMotion } from '../utils/motion';
import { subscribeToast, ToastKind, ToastPayload } from '../utils/toast';

const KIND: Record<
  ToastKind,
  { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string; border: string }
> = {
  info: { icon: 'information-circle-outline', color: COLORS.primary, bg: COLORS.surface, border: COLORS.primaryBorder },
  success: { icon: 'checkmark-circle-outline', color: COLORS.success, bg: COLORS.successLight, border: COLORS.success },
  error: { icon: 'alert-circle-outline', color: COLORS.danger, bg: COLORS.surface, border: COLORS.dangerLight },
};

const SHOW_MS = 2600;

export default function ToastHost() {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  const [timer] = useState<{ id: ReturnType<typeof setTimeout> | null }>({ id: null });

  useEffect(() => () => {
    if (timer.id) clearTimeout(timer.id);
  }, [timer]);

  useEffect(() => {
    return subscribeToast((payload) => {
      if (timer.id) clearTimeout(timer.id);
      setToast(payload);
      progress.stopAnimation();
      if (reduced) {
        progress.setValue(1);
      } else {
        progress.setValue(0);
        Animated.timing(progress, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
      timer.id = setTimeout(() => {
        Animated.timing(progress, {
          toValue: 0,
          duration: reduced ? 0 : 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setToast(null);
        });
      }, SHOW_MS);
    });
  }, [progress, reduced, timer]);

  if (!toast) return null;
  const tone = KIND[toast.kind];

  return (
    <View style={[styles.host, { paddingBottom: Platform.OS === 'web' ? 78 : Math.max(insets.bottom, 12) + 58 }]} pointerEvents="none">
      <Animated.View
        style={[
          styles.toast,
          { borderColor: tone.border, backgroundColor: tone.bg },
          {
            opacity: progress,
            transform: [
              { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
              { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) },
            ],
          },
        ]}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        <Ionicons name={tone.icon} size={18} color={tone.color} />
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{toast.title}</Text>
          {!!toast.message && <Text style={styles.message} numberOfLines={3}>{toast.message}</Text>}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  toast: {
    width: '100%',
    maxWidth: Math.min(LAYOUT.maxForm, 420),
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    shadowColor: '#10141B',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  title: { ...TYPO.body, fontSize: 13.5, fontWeight: '700', letterSpacing: -0.1 },
  message: { ...TYPO.meta, fontSize: 12, lineHeight: 17 },
});
