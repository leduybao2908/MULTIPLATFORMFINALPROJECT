import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, Alert, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import {
  listenSellerRequests,
  listenSellers,
  approveSeller,
  rejectSeller,
  revokeSeller,
} from '../../service/userService';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import { UserProfile } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

type Tab = 'pending' | 'sellers';

export default function AdminSellersScreen() {
  const { role } = useAuth();
  const { gutter } = useResponsive();
  const [tab, setTab] = useState<Tab>('pending');
  const [pending, setPending] = useState<UserProfile[]>([]);
  const [sellers, setSellers] = useState<UserProfile[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const allowed = can.manageUsers(role);

  useEffect(() => {
    if (!allowed) return;
    const u1 = listenSellerRequests(setPending);
    const u2 = listenSellers(setSellers);
    return () => {
      u1();
      u2();
    };
  }, [allowed]);

  if (!allowed) return null;

  const run = async (uid: string, fn: (uid: string) => Promise<void>) => {
    try {
      setBusyId(uid);
      await fn(uid);
    } catch (e: any) {
      Alert.alert('Lỗi', e.message);
    } finally {
      setBusyId(null);
    }
  };

  const confirmRevoke = (u: UserProfile) =>
    Alert.alert('Thu hồi quyền người bán', `Chuyển ${u.name} về người mua?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Thu hồi', style: 'destructive', onPress: () => run(u.uid, revokeSeller) },
    ]);

  const data = tab === 'pending' ? pending : sellers;

  const TABS: { key: Tab; label: string; count: number }[] = [
    { key: 'pending', label: 'Chờ duyệt', count: pending.length },
    { key: 'sellers', label: 'Người bán', count: sellers.length },
  ];

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.header,
          { maxWidth: LAYOUT.maxFeed, paddingHorizontal: gutter },
        ]}
      >
        <Text style={styles.eyebrow}>Quản trị</Text>
        <Text style={styles.title}>Người bán</Text>

        <View style={styles.tabs}>
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={({ hovered }: any) => [
                  styles.tab,
                  webCursor,
                  active && styles.tabOn,
                  !active && hovered && styles.tabHover,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabText, active && styles.tabTextOn]}>{t.label}</Text>
                <Text style={[styles.tabCount, active && styles.tabCountOn]}>{t.count}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={data}
        keyExtractor={(u) => u.uid}
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={[
          styles.listContent,
          { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
        ]}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title={tab === 'pending' ? 'Không có yêu cầu nào' : 'Chưa có người bán'}
            subtitle={
              tab === 'pending'
                ? 'Tài khoản đăng ký mở gian hàng sẽ xuất hiện ở đây để xét duyệt.'
                : 'Người bán đã duyệt sẽ được liệt kê tại đây.'
            }
          />
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Avatar name={item.name} uri={item.avatar || undefined} size={40} />
            <View style={styles.rowBody}>
              <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.email} numberOfLines={1}>{item.email}</Text>
            </View>

            {tab === 'pending' ? (
              <View style={styles.rowActions}>
                <Pressable
                  onPress={() => run(item.uid, approveSeller)}
                  disabled={busyId === item.uid}
                  style={({ hovered, pressed }: any) => [
                    styles.actionBtn,
                    styles.approveBtn,
                    webCursor,
                    hovered && { backgroundColor: COLORS.primaryHover },
                    pressed && { transform: [{ scale: 0.96 }] },
                    busyId === item.uid && { opacity: 0.5 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Duyệt ${item.name}`}
                >
                  {busyId === item.uid ? (
                    <Ionicons name="hourglass-outline" size={14} color={COLORS.white} />
                  ) : (
                    <Ionicons name="checkmark" size={14} color={COLORS.white} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => run(item.uid, rejectSeller)}
                  disabled={busyId === item.uid}
                  style={({ hovered }: any) => [
                    styles.actionBtn,
                    webCursor,
                    hovered && { backgroundColor: COLORS.surfaceMuted },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Từ chối ${item.name}`}
                >
                  <Ionicons name="close" size={15} color={COLORS.textMuted} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => confirmRevoke(item)}
                disabled={busyId === item.uid}
                style={({ hovered }: any) => [
                  styles.revokeBtn,
                  webCursor,
                  hovered && { borderColor: COLORS.danger },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Thu hồi quyền của ${item.name}`}
              >
                <Text style={styles.revokeText}>Thu hồi</Text>
              </Pressable>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: SPACING.lg,
    backgroundColor: COLORS.bg,
  },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  title: { ...TYPO.display, fontSize: 24 },
  tabs: {
    flexDirection: 'row',
    gap: 20,
    marginTop: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabOn: { borderBottomColor: COLORS.text },
  tabHover: { borderBottomColor: COLORS.borderStrong },
  tabText: { fontSize: 13.5, fontWeight: '600', color: COLORS.textMuted },
  tabTextOn: { color: COLORS.text, fontWeight: '700' },
  tabCount: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, ...TYPO.numeric },
  tabCountOn: { color: COLORS.textSecondary },
  listContent: { paddingVertical: SPACING.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowBody: { flex: 1, gap: 2 },
  name: { ...TYPO.body, fontSize: 14, fontWeight: '700', letterSpacing: -0.15 },
  email: { ...TYPO.meta, fontSize: 12 },
  rowActions: { flexDirection: 'row', gap: 6 },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  approveBtn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  revokeBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  revokeText: { fontSize: 12, fontWeight: '600', color: COLORS.danger },
});
