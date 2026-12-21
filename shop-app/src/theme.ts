import { Platform, TextStyle, ViewStyle } from 'react-native';

// Bảng màu: nền trung tính lạnh, MỘT màu nhấn duy nhất, giá dùng màu mực.
// Đỏ chỉ dành cho lỗi/phá huỷ, không dùng làm màu trang trí.
export const COLORS = {
  bg: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceMuted: '#F2F4F7',
  surfaceTint: '#EFF3FD',
  text: '#10141B',
  textSecondary: '#4A535F',
  textMuted: '#7B8593',
  border: '#E7EAEF',
  borderStrong: '#D2D8E1',
  primary: '#2A5BD7',
  primaryHover: '#1F49B4',
  primaryLight: '#EDF2FE',
  primaryBorder: '#C9D8FA',
  danger: '#BE2A3E',
  dangerLight: '#FBECEE',
  success: '#1E7A4B',
  successLight: '#E8F5EE',
  warning: '#96601A',
  warningLight: '#FBF3E6',
  price: '#10141B',
  white: '#FFFFFF',
  overlay: 'rgba(16, 20, 27, 0.48)',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const LAYOUT = {
  maxCatalog: 1180,
  maxFeed: 720,
  maxForm: 520,
  maxAuth: 460,
} as const;

// Thang chữ: tiêu đề siết tracking, số liệu dùng tabular-nums
export const TYPO = {
  display: {
    fontSize: 27,
    lineHeight: 33,
    fontWeight: '800' as const,
    letterSpacing: -0.9,
    color: COLORS.text,
  } satisfies TextStyle,
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.35,
    color: COLORS.text,
  } satisfies TextStyle,
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '700' as const,
    letterSpacing: 1.1,
    textTransform: 'uppercase' as const,
    color: COLORS.textMuted,
  } satisfies TextStyle,
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.text,
  } satisfies TextStyle,
  meta: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textMuted,
  } satisfies TextStyle,
  numeric: {
    fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
  },
};

// Bóng đổ nhuộm theo nền, nhiều tầng — không dùng glow
export const ELEVATION = {
  none: {} as ViewStyle,
  xs: Platform.select({
    web: {
      shadowColor: '#10141B',
      shadowOpacity: 0.04,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 1 },
    } as ViewStyle,
    default: { elevation: 1 },
  }) as ViewStyle,
  sm: Platform.select({
    web: {
      shadowColor: '#10141B',
      shadowOpacity: 0.06,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 4 },
    } as ViewStyle,
    default: {
      elevation: 2,
      shadowColor: '#10141B',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
    } as ViewStyle,
  }) as ViewStyle,
  md: Platform.select({
    web: {
      shadowColor: '#10141B',
      shadowOpacity: 0.09,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 10 },
    } as ViewStyle,
    default: {
      elevation: 5,
      shadowColor: '#10141B',
      shadowOpacity: 0.1,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    } as ViewStyle,
  }) as ViewStyle,
};

export const CARD_SHADOW: ViewStyle = ELEVATION.sm;
export const FLOATING_SHADOW: ViewStyle = ELEVATION.md;

// Nhịp chuyển động: chỉ transform/opacity, easing giảm tốc
export const MOTION = {
  fast: 150,
  base: 240,
  slow: 380,
  stagger: 45,
} as const;

export const HEADER_OPTIONS = {
  headerStyle: {
    backgroundColor: COLORS.bg,
  },
  headerShadowVisible: false,
  headerTintColor: COLORS.text,
  headerTitleStyle: {
    fontWeight: '700' as const,
    fontSize: 16,
    letterSpacing: -0.3,
    color: COLORS.text,
  },
  contentStyle: {
    backgroundColor: COLORS.bg,
  },
};

export const webCursor: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

// Phản hồi chạm nhất quán cho mọi phần tử bấm được
export const pressFeedback = (pressed?: boolean): ViewStyle =>
  pressed ? { transform: [{ scale: 0.985 }], opacity: 0.94 } : {};

// Hairline thay cho card ở các danh sách dày đặc
export const hairline: ViewStyle = {
  borderTopWidth: 1,
  borderTopColor: COLORS.border,
};
