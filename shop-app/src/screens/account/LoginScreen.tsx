import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { authErrorMessage } from '../../utils/errors';
import { notify } from '../../utils/dialog';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO } from '../../theme';

export default function LoginScreen({ navigation }: any) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async () => {
    setError('');
    if (!email.trim() || !password) {
      return setError('Nhập email và mật khẩu để tiếp tục');
    }
    try {
      setLoading(true);
      await login(email.trim(), password);
    } catch (e) {
      const msg = authErrorMessage(e);
      setError(msg);
      notify('Đăng nhập thất bại', msg);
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
        <View style={styles.mark}>
          <Ionicons name="storefront" size={22} color={COLORS.primary} />
        </View>

        <Text style={styles.eyebrow}>Chợ cộng đồng</Text>
        <Text style={styles.title}>Đăng nhập</Text>
        <Text style={styles.sub}>
          Mua hàng, nhắn tin với người bán và theo dõi đơn ở một nơi.
        </Text>

        <View style={styles.form}>
          <AppInput
            label="Email"
            placeholder="ban@vidu.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <AppInput
            label="Mật khẩu"
            placeholder="Tối thiểu 6 ký tự"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={onSubmit}
            error={error || undefined}
          />
        </View>

        <AppButton title="Đăng nhập" icon="arrow-forward" onPress={onSubmit} loading={loading} />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Chưa có tài khoản?</Text>
          <Text
            style={styles.link}
            onPress={() => navigation.navigate('Register')}
            accessibilityRole="link"
          >
            Tạo tài khoản
          </Text>
        </View>

        <Text style={styles.hint}>
          Bạn vẫn xem được sản phẩm ở tab Mua sắm mà không cần đăng nhập.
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
  },
  mark: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 6 },
  title: { ...TYPO.display, fontSize: 25 },
  sub: { ...TYPO.meta, lineHeight: 19, marginTop: 6 },
  form: { marginTop: SPACING.lg },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.lg,
  },
  footerText: { ...TYPO.meta },
  link: { ...TYPO.body, fontSize: 13.5, fontWeight: '700', color: COLORS.primary },
  hint: {
    ...TYPO.meta,
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: SPACING.lg,
    lineHeight: 17,
  },
});
