import React from 'react';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import MainTabs from './src/navigation/MainTabs';
import ToastHost from './src/components/Toast';
import { COLORS, RADIUS, SPACING, TYPO } from './src/theme';

function BootScreen() {
  return (
    <View style={styles.boot}>
      <View style={styles.mark}>
        <Ionicons name="storefront" size={24} color={COLORS.primary} />
      </View>
      <Text style={styles.brand}>Chợ cộng đồng</Text>
      <Text style={styles.tagline}>Mua bán và trò chuyện trực tiếp với người bán</Text>
      <ActivityIndicator color={COLORS.textMuted} size="small" style={{ marginTop: SPACING.xxl }} />
    </View>
  );
}

function Root() {
  const { loading } = useAuth();
  if (loading) return <BootScreen />;
  return (
    <NavigationContainer>
      <MainTabs />
      <ToastHost />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Root />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
  },
  mark: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  brand: { ...TYPO.display, fontSize: 20, letterSpacing: -0.6 },
  tagline: {
    ...TYPO.meta,
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 260,
    lineHeight: 18,
  },
});
