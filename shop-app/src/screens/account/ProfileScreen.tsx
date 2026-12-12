import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../service/firebase';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import AppButton from '../../components/AppButton';
import Avatar from '../../components/Avatar';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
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
  color?: string;
};

function MenuRow({ icon, title, subtitle, onPress, color = COLORS.primary }: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ hovered, pressed }: any) => [
        styles.menuRow,
        webCursor,
        hovered && { backgroundColor: COLORS.surfaceMuted },
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={[styles.menuIcon, { backgroundColor: COLORS.primaryLight }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSub}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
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
        <Avatar name={user.name} size={76} />
        <View style={styles.profileInfo}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
          <View style={styles.roleBadge}>
            <Ionicons name="shield-checkmark-outline" size={13} color={COLORS.primary} />
            <Text style={styles.roleText}>{ROLE_LABEL[user.role]}</Text>
          </View>
        </View>
      </View>

      {/* Trạng thái nâng cấp người bán */}
      {user.role === 'buyer' && user.sellerStatus === 'none' && (
        <View style={styles.bannerCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Mở gian hàng của riêng bạn</Text>
            <Text style={styles.bannerSub}>Đăng ký quyền Người bán để đăng sản phẩm và quản lý đơn.</Text>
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
        <View style={[styles.bannerCard, styles.pendingCard]}>
          <Ionicons name="time-outline" size={20} color={COLORS.warning} />
          <Text style={styles.pendingText}>Yêu cầu nâng cấp Người bán đang chờ quản trị viên duyệt.</Text>
        </View>
      )}

      {/* Nhóm Mua sắm */}
      <Text style={styles.sectionLabel}>Hoạt động mua hàng</Text>
      <View style={styles.menuGroup}>
        <MenuRow
          icon="bag-handle-outline"
          title="Đơn mua của tôi"
          subtitle="Theo dõi trạng thái và lịch sử đơn hàng"
          onPress={() => navigation.navigate('MyOrders')}
        />
      </View>

      {/* Nhóm Kênh người bán */}
      {can.manageProduct(role) && (
        <>
          <Text style={styles.sectionLabel}>Kênh người bán</Text>
          <View style={styles.menuGroup}>
            <MenuRow
              icon="receipt-outline"
              title="Quản lý đơn bán"
              subtitle="Xác nhận đi đơn hoặc xử lý đơn chờ"
              onPress={() => navigation.navigate('SellerOrders')}
            />
            <View style={styles.divider} />
            <MenuRow
              icon="bar-chart-outline"
              title="Thống kê doanh thu"
              subtitle="Xem doanh số và mặt hàng bán chạy"
              onPress={() => navigation.navigate('SellerStats')}
            />
          </View>
        </>
      )}

      {/* Nhóm Quản trị */}
      {role === 'admin' && (
        <>
          <Text style={styles.sectionLabel}>Quản trị hệ thống</Text>
          <View style={styles.menuGroup}>
            <MenuRow
              icon="people-outline"
              title="Duyệt người bán"
              subtitle="Quản lý yêu cầu mở gian hàng và phân quyền"
              onPress={() => navigation.navigate('AdminSellers')}
            />
          </View>
        </>
      )}

      <View style={styles.logoutWrap}>
        <AppButton title="Đăng xuất" icon="log-out-outline" variant="danger" onPress={logout} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  container: { paddingVertical: SPACING.lg, paddingBottom: 36 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  profileInfo: { flex: 1 },
  name: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  email: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  roleText: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    ...CARD_SHADOW,
  },
  bannerTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  bannerSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2, lineHeight: 17 },
  pendingCard: {
    backgroundColor: COLORS.warningLight,
    borderColor: '#FDE68A',
  },
  pendingText: { flex: 1, color: COLORS.warning, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: SPACING.xl,
    marginBottom: SPACING.sm,
    marginLeft: 4,
  },
  menuGroup: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  menuSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  divider: { height: 1, backgroundColor: COLORS.surfaceMuted, marginLeft: 66 },
  logoutWrap: { marginTop: SPACING.xxl },
});
