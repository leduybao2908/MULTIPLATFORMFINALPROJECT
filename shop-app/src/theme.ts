import { Platform, ViewStyle } from 'react-native';

export const COLORS = {
  bg: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  surfaceTint: '#EFF6FF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  primaryLight: '#EFF6FF',
  primaryBorder: '#BFDBFE',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  success: '#15803D',
  successLight: '#DCFCE7',
  warning: '#B45309',
  warningLight: '#FEF3C7',
  price: '#DC2626',
  white: '#FFFFFF',
  overlay: 'rgba(15, 23, 42, 0.45)',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const LAYOUT = {
  maxCatalog: 1120,
  maxFeed: 760,
  maxForm: 540,
  maxAuth: 420,
} as const;

export const CARD_SHADOW: ViewStyle = Platform.select({
  web: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
  },
  default: {
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
}) as ViewStyle;

export const HEADER_OPTIONS = {
  headerStyle: {
    backgroundColor: COLORS.surface,
  },
  headerShadowVisible: false,
  headerTintColor: COLORS.text,
  headerTitleStyle: {
    fontWeight: '700' as const,
    fontSize: 17,
    color: COLORS.text,
  },
  contentStyle: {
    backgroundColor: COLORS.bg,
  },
};

export const webCursor: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};
