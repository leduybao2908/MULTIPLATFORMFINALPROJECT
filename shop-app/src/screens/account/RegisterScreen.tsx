import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { authErrorMessage } from '../../utils/errors';
import { notify } from '../../utils/dialog';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO } from '../../theme';

export default function RegisterScreen({ navigation }: any) {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async () => {
    setError('');
    if (!name.trim() || !email.trim() || !password) {
      return setError('Điền đủ họ tên, email và mật khẩu');
    }
    if (password.length < 6) return setError('Mật khẩu phải có ít nhất 6 ký tự');
    if (password !== confirm) return setError('Mật khẩu nhập lại không khớp');

    try {
      setLoading(true);
      await register(name.trim(), email.trim(), password);
    } catch (e) {
      const msg = authErrorMessage(e);
      setError(msg);
      notify('Đăng ký thất bại', msg);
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
          <Ionicons name="person-add" size={21} color={COLORS.primary} />
        </View>

        <Text style={styles.eyebrow}>Bắt đầu</Text>
        <Text style={styles.title}>Tạo tài khoản</Text>
        <Text style={styles.sub}>
          Mua hàng, lưu giỏ và mở gian hàng khi bạn sẵn sàng.
        </Text>

        <View style={styles.form}>
          <AppInput label="Họ và tên" placeholder="Trần Minh Khôi" value={name} onChangeText={setName} />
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
          />
          <AppInput
            label="Nhập lại mật khẩu"
            placeholder="Xác nhận mật khẩu"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={onSubmit}
            error={error || undefined}
          />
        </View>

        <AppButton title="Đăng ký" icon="arrow-forward" onPress={onSubmit} loading={loading} />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Đã có tài khoản?</Text>
          <Text
            style={styles.link}
            onPress={() => navigation.goBack()}
            accessibilityRole="link"
          >
            Đăng nhập
          </Text>
        </View>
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
});
