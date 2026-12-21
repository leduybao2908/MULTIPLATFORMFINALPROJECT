import React from 'react';
import {
  Pressable,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, webCursor } from '../theme';

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'outline' | 'danger' | 'ghost';
  size?: 'md' | 'sm';
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
};

export default function AppButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  size = 'md',
  icon,
  style,
}: Props) {
  const isOutline = variant === 'outline';
  const isDanger = variant === 'danger';
  const isGhost = variant === 'ghost';

  const bg = isDanger
    ? COLORS.danger
    : isOutline
      ? COLORS.surface
      : isGhost
        ? 'transparent'
        : COLORS.primary;
  const border = isDanger
    ? COLORS.danger
    : isGhost
      ? 'transparent'
      : isOutline
        ? COLORS.borderStrong
        : COLORS.primary;
  const color = isOutline ? COLORS.primary : isGhost ? COLORS.textSecondary : COLORS.white;
  const off = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: off, busy: loading }}
      android_ripple={{ color: 'rgba(0,0,0,0.08)' }}
      style={({ pressed, hovered }: any) => [
        styles.btn,
        size === 'sm' ? styles.btnSm : styles.btnMd,
        !off && webCursor,
        {
          backgroundColor: hovered && !off && isOutline ? COLORS.primaryLight : bg,
          borderColor: hovered && !off && isOutline ? COLORS.primaryBorder : border,
          opacity: off ? 0.5 : 1,
          transform: [{ translateY: pressed && !off ? 1 : 0 }, { scale: pressed && !off ? 0.985 : 1 }],
        },
        hovered && !off && !isOutline && !isGhost && styles.btnHoverLift,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} size="small" />
      ) : (
        <View style={styles.inner}>
          {icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={color} />}
          <Text
            style={[styles.text, size === 'sm' && styles.textSm, { color }]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 5,
  },
  btnMd: {
    minHeight: 46,
    paddingVertical: 11,
    paddingHorizontal: 16,
  },
  btnSm: {
    minHeight: 38,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  btnHoverLift: {
    shadowColor: '#0B1220',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  text: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  textSm: {
    fontSize: 13,
    fontWeight: '600',
  },
});
