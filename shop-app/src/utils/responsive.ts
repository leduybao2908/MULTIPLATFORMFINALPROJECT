import { Platform, useWindowDimensions } from 'react-native';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isTablet = width >= 680;
  const isDesktop = width >= 1024;
  const isCompact = width < 380;

  return {
    width,
    height,
    isWeb,
    isTablet,
    isDesktop,
    isCompact,
    gutter: isDesktop ? 24 : isTablet ? 20 : 12,
  };
}
