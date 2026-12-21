import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../service/firebase';
import { pickImages } from '../../service/imageService';
import { useAuth } from '../../context/AuthContext';
import { notify } from '../../utils/dialog';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import Avatar from '../../components/Avatar';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

const PHONE_RE = /^\d{9,11}$/;
const MAX_IMAGE_CHARS = 850_000;

export default function EditProfileScreen({ navigation }: any) {
  const { user } = useAuth();
  const { gutter } = useResponsive();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [avatar, setAvatar] = useState(user?.avatar ?? '');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!user) return null;

  const chooseAvatar = async () => {
    try {
      setPicking(true);
      const [uri] = await pickImages(1);
      if (!uri) return;
      if (uri.length > MAX_IMAGE_CHARS) {
        return notify('Ảnh quá nặng', 'Hãy chọn ảnh khác nhỏ hơn.');
      }
      setAvatar(uri);
    } catch (e: any) {
      notify('Không chọn được ảnh', e.message);
    } finally {
      setPicking(false);
    }
  };

  const onSubmit = async () => {
    setError('');
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) return setError('Tên hiển thị không được để trống');
    if (trimmedPhone && !PHONE_RE.test(trimmedPhone)) {
      return setError('Số điện thoại phải là 9-11 chữ số');
    }

    try {
      setSaving(true);
      await updateDoc(doc(db, 'users', user.uid), {
        name: trimmedName,
        phone: trimmedPhone,
        avatar,
        updatedAt: serverTimestamp(),
      });

      try {
        if (auth.currentUser) {
          await updateProfile(auth.currentUser, {
            displayName: trimmedName,
            photoURL: avatar || null,
          });
        }
      } catch (e: any) {
        console.warn('updateProfile', e.message);
      }

      notify('Đã lưu', 'Thông tin cá nhân đã được cập nhật.');
      navigation.goBack();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { maxWidth: LAYOUT.maxForm, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.identity}>
        <Avatar name={name || user.name} uri={avatar || undefined} size={84} />
        <View style={styles.identityBody}>
          <Text style={styles.identityName} numberOfLines={1}>{name || user.name}</Text>
          <Text style={styles.identityMeta}>{user.email}</Text>
          <View style={styles.avatarActions}>
            <Pressable
              onPress={chooseAvatar}
              style={({ hovered, pressed }: any) => [
                styles.chip,
                webCursor,
                hovered && { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
                pressed && { transform: [{ scale: 0.97 }] },
              ]}
              disabled={picking}
              accessibilityRole="button"
            >
              <Ionicons name="image-outline" size={14} color={COLORS.primary} />
              <Text style={styles.chipText}>
                {picking ? 'Đang chọn…' : avatar ? 'Đổi ảnh' : 'Chọn ảnh'}
              </Text>
            </Pressable>
            {!!avatar && (
              <Pressable
                onPress={() => setAvatar('')}
                style={({ hovered }: any) => [
                  styles.chip,
                  webCursor,
                  hovered && { borderColor: COLORS.danger },
                ]}
                accessibilityRole="button"
              >
                <Ionicons name="trash-outline" size={13} color={COLORS.danger} />
                <Text style={[styles.chipText, { color: COLORS.danger }]}>Gỡ</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      <View style={styles.group}>
        <AppInput
          label="Tên hiển thị"
          placeholder="Trần Minh Khôi"
          value={name}
          onChangeText={setName}
        />
        <AppInput
          label="Số điện thoại"
          placeholder="0912 345 678"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          error={error || undefined}
        />
        <AppInput
          label="Email"
          value={user.email}
          editable={false}
          hint="Email dùng để đăng nhập nên chưa đổi được tại đây."
        />
      </View>

      <AppButton title="Lưu thay đổi" icon="checkmark" onPress={onSubmit} loading={saving} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingTop: SPACING.lg, paddingBottom: 32, gap: SPACING.lg },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  identityBody: { flex: 1, gap: 2 },
  identityName: { ...TYPO.title, fontSize: 18 },
  identityMeta: { ...TYPO.meta, fontSize: 12.5 },
  avatarActions: { flexDirection: 'row', gap: 8, marginTop: 9 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  group: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
});
