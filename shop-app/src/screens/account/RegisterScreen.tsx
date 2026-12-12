import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { authErrorMessage } from '../../utils/errors';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING } from '../../theme';

export default function RegisterScreen({ navigation }: any) {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!name.trim() || !email.trim() || !password) {
      return Alert.alert('Thiếu thông tin', 'Vui lòng nhập đầy đủ các trường');
    }
    if (password !== confirm) {
      return Alert.alert('Lỗi', 'Mật khẩu nhập lại không khớp');
    }
    try {
      setLoading(true);
      await register(name.trim(), email.trim(), password);
    } catch (e) {
      Alert.alert('Đăng ký thất bại', authErrorMessage(e));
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
          <Ionicons name="person-add" size={26} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>Tạo tài khoản</Text>
        <Text style={styles.sub}>Tham gia mua sắm và kết nối cùng cộng đồng</Text>

        <AppInput label="Họ và tên" placeholder="Nguyễn Văn A" value={name} onChangeText={setName} />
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
        />

        <View style={{ marginTop: SPACING.sm }}>
          <AppButton title="Đăng ký" icon="checkmark-circle-outline" onPress={onSubmit} loading={loading} />
          <AppButton title="Đã có tài khoản? Đăng nhập" variant="outline" onPress={() => navigation.goBack()} />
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
});
