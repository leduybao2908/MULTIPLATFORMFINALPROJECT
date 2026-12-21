import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../service/firebase';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import AppButton from '../../components/AppButton';
import Avatar from '../../components/Avatar';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

const ROLE_LABEL: Record<string, string> = {
  buyer: 'Người mua',
  seller: 'Người bán',
  admin: 'Quản trị viên',
};

type MenuItemProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
};

function MenuRow({ icon, title, subtitle, onPress }: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ hovered, pressed }: any) => [
        styles.menuRow,
        webCursor,
        hovered && { backgroundColor: COLORS.surfaceMuted },
        pressed && { opacity: 0.9 },
      ]}
    >
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={17} color={COLORS.textSecondary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSub}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={15} color={COLORS.borderStrong} />
    </Pressable>
  );
}

export default function ProfileScreen({ navigation }: any) {
  const { user, role, logout } = useAuth();
  const { gutter } = useResponsive();
  const [loading, setLoading] = useState(false);
  if (!user) return null;

  const requestSeller = async () => {
    try {
      setLoading(true);
      await updateDoc(doc(db, 'users', user.uid), { sellerStatus: 'pending' });
      Alert.alert('Đã gửi yêu cầu', 'Vui lòng chờ quản trị viên duyệt.');
    } catch (e: any) {
      Alert.alert('Lỗi', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.container,
        { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
      ]}
    >
      {/* Thẻ thông tin cá nhân */}
      <View style={styles.profileCard}>
        <Avatar name={user.name} uri={user.avatar || undefined} size={64} />
        <View style={styles.profileInfo}>
          <Text style={styles.name} numberOfLines={1}>{user.name}</Text>
          <Text style={styles.contact} numberOfLines={1}>{user.email}</Text>
          {!!user.phone && <Text style={styles.contact} numberOfLines={1}>{user.phone}</Text>}
        </View>
        <View style={styles.cardActions}>
          <View style={styles.roleTag}>
            <Text style={styles.roleText}>{ROLE_LABEL[user.role]}</Text>
          </View>
          <Pressable
            onPress={() => navigation.navigate('EditProfile')}
            hitSlop={8}
            style={({ hovered, pressed }: any) => [
              styles.editBtn,
              webCursor,
              hovered && { backgroundColor: COLORS.surfaceMuted },
              pressed && { transform: [{ scale: 0.94 }] },
            ]}
            accessibilityLabel="Chỉnh sửa hồ sơ"
          >
            <Ionicons name="create-outline" size={17} color={COLORS.textSecondary} />
          </Pressable>
        </View>
      </View>

      {/* Trạng thái nâng cấp người bán */}
      {user.role === 'buyer' && user.sellerStatus === 'none' && (
        <View style={styles.banner}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.bannerTitle}>Mở gian hàng của bạn</Text>
            <Text style={styles.bannerSub}>Đăng ký quyền người bán để đăng sản phẩm và nhận đơn.</Text>
          </View>
          <AppButton
            title="Đăng ký"
            size="sm"
            variant="outline"
            onPress={requestSeller}
            loading={loading}
            style={{ marginVertical: 0 }}
          />
        </View>
      )}
      {user.role === 'buyer' && user.sellerStatus === 'pending' && (
        <View style={[styles.banner, styles.bannerPending]}>
          <Ionicons name="time-outline" size={17} color={COLORS.warning} />
          <Text style={styles.pendingText}>Yêu cầu nâng cấp người bán đang chờ duyệt.</Text>
        </View>
      )}

      <Text style={styles.sectionLabel}>Mua hàng</Text>
      <View style={styles.menuGroup}>
        <MenuRow
          icon="bag-handle-outline"
          title="Đơn mua của tôi"
          subtitle="Trạng thái và lịch sử đơn"
          onPress={() => navigation.navigate('MyOrders')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="person-outline"
          title="Chỉnh sửa hồ sơ"
          subtitle="Tên, số điện thoại, ảnh đại diện"
          onPress={() => navigation.navigate('EditProfile')}
        />
      </View>

      {can.manageProduct(role) && (
        <>
          <Text style={styles.sectionLabel}>Kênh người bán</Text>
          <View style={styles.menuGroup}>
            <MenuRow
              icon="pricetags-outline"
              title="Quản lý sản phẩm"
              subtitle="Thêm, sửa, ẩn hoặc xóa sản phẩm"
              onPress={() => navigation.getParent()?.navigate('Shop', { screen: 'ManageProducts' })}
            />
            <View style={styles.divider} />
            <MenuRow
              icon="receipt-outline"
              title="Quản lý đơn bán"
              subtitle="Xác nhận đi đơn hoặc từ chối"
              onPress={() => navigation.navigate('SellerOrders')}
            />
            <View style={styles.divider} />
            <MenuRow
              icon="bar-chart-outline"
              title="Thống kê doanh thu"
              subtitle="Doanh số và mặt hàng bán chạy"
              onPress={() => navigation.navigate('SellerStats')}
            />
          </View>
        </>
      )}

      {role === 'admin' && (
        <>
          <Text style={styles.sectionLabel}>Quản trị</Text>
          <View style={styles.menuGroup}>
            <MenuRow
              icon="people-outline"
              title="Duyệt người bán"
              subtitle="Yêu cầu mở gian hàng và phân quyền"
              onPress={() => navigation.navigate('AdminSellers')}
            />
          </View>
        </>
      )}

      <View style={styles.logoutWrap}>
        <AppButton title="Đăng xuất" icon="log-out-outline" variant="ghost" onPress={logout} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  container: { paddingTop: SPACING.lg, paddingBottom: 40 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileInfo: { flex: 1, gap: 2 },
  name: { ...TYPO.title, fontSize: 19 },
  contact: { ...TYPO.meta, fontSize: 12.5 },
  cardActions: { alignItems: 'flex-end', gap: 8 },
  roleTag: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  roleText: { ...TYPO.sectionLabel, fontSize: 9.5, color: COLORS.textSecondary },
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  bannerTitle: { ...TYPO.body, fontSize: 13.5, fontWeight: '700' },
  bannerSub: { ...TYPO.meta, fontSize: 12, lineHeight: 17 },
  bannerPending: { backgroundColor: COLORS.warningLight, borderColor: COLORS.warningLight },
  pendingText: { ...TYPO.meta, flex: 1, color: COLORS.warning, fontWeight: '600', lineHeight: 18 },
  sectionLabel: {
    ...TYPO.sectionLabel,
    marginTop: SPACING.xxl,
    marginBottom: SPACING.sm,
    marginLeft: 2,
  },
  menuGroup: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceMuted,
  },
  menuTitle: { ...TYPO.body, fontSize: 14, fontWeight: '600', letterSpacing: -0.15 },
  menuSub: { ...TYPO.meta, fontSize: 11.5, marginTop: 2 },
  divider: { height: 1, backgroundColor: COLORS.border, marginLeft: 60 },
  logoutWrap: { marginTop: SPACING.xxl },
});
