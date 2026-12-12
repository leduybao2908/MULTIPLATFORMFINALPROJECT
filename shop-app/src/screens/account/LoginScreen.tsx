import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { authErrorMessage } from '../../utils/errors';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING } from '../../theme';

export default function LoginScreen({ navigation }: any) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!email.trim() || !password) {
      return Alert.alert('Thiếu thông tin', 'Vui lòng nhập email và mật khẩu');
    }
    try {
      setLoading(true);
      await login(email.trim(), password);
    } catch (e) {
      Alert.alert('Đăng nhập thất bại', authErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.outer}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <View style={styles.logoBadge}>
          <Ionicons name="storefront" size={28} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>Chào mừng trở lại</Text>
        <Text style={styles.sub}>Đăng nhập để mua hàng, nhắn tin và quản lý đơn</Text>

        <AppInput
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <AppInput
          label="Mật khẩu"
          placeholder="Nhập mật khẩu"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          returnKeyType="done"
          onSubmitEditing={onSubmit}
        />

        <View style={{ marginTop: SPACING.sm }}>
          <AppButton title="Đăng nhập" icon="log-in-outline" onPress={onSubmit} loading={loading} />
          <AppButton
            title="Chưa có tài khoản? Đăng ký"
            variant="outline"
            onPress={() => navigation.navigate('Register')}
          />
        </View>

        <Text style={styles.hint}>
          Bạn vẫn có thể xem sản phẩm ở tab Mua sắm mà không cần đăng nhập.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  outer: {
    flexGrow: 1,
    padding: SPACING.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: LAYOUT.maxAuth,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xxl,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: SPACING.md,
  },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text, textAlign: 'center' },
  sub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 4, marginBottom: SPACING.lg },
  hint: { marginTop: SPACING.md, color: COLORS.textMuted, textAlign: 'center', fontSize: 12, lineHeight: 18 },
});
