import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, Alert, StyleSheet } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import {
  listenSellerRequests,
  listenSellers,
  approveSeller,
  rejectSeller,
  revokeSeller,
} from '../../service/userService';
import AppButton from '../../components/AppButton';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import { UserProfile } from '../../types';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

type Tab = 'pending' | 'sellers';

export default function AdminSellersScreen() {
  const { role } = useAuth();
  const { gutter } = useResponsive();
  const [tab, setTab] = useState<Tab>('pending');
  const [pending, setPending] = useState<UserProfile[]>([]);
  const [sellers, setSellers] = useState<UserProfile[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!can.manageUsers(role)) return;
    const u1 = listenSellerRequests(setPending);
    const u2 = listenSellers(setSellers);
    return () => {
      u1();
      u2();
    };
  }, [role]);

  if (!can.manageUsers(role)) return null;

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

  return (
    <View style={styles.screen}>
      <View style={styles.tabsOuter}>
        <View style={[styles.tabs, { maxWidth: LAYOUT.maxFeed }]}>
          <Pressable
            style={[styles.tab, webCursor, tab === 'pending' && styles.tabOn]}
            onPress={() => setTab('pending')}
          >
            <Text style={[styles.tabText, tab === 'pending' && styles.tabTextOn]}>
              Chờ duyệt ({pending.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, webCursor, tab === 'sellers' && styles.tabOn]}
            onPress={() => setTab('sellers')}
          >
            <Text style={[styles.tabText, tab === 'sellers' && styles.tabTextOn]}>
              Người bán ({sellers.length})
            </Text>
          </Pressable>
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
            title={tab === 'pending' ? 'Không có yêu cầu nào đang chờ' : 'Chưa có người bán nào'}
            subtitle="Các tài khoản đăng ký mở gian hàng sẽ hiển thị tại đây để bạn xét duyệt."
          />
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.userRow}>
              <Avatar name={item.name} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.email}>{item.email}</Text>
              </View>
            </View>
            {tab === 'pending' ? (
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    title="Duyệt"
                    size="sm"
                    onPress={() => run(item.uid, approveSeller)}
                    loading={busyId === item.uid}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    title="Từ chối"
                    variant="outline"
                    size="sm"
                    onPress={() => run(item.uid, rejectSeller)}
                    disabled={busyId === item.uid}
                  />
                </View>
              </View>
            ) : (
              <AppButton
                title="Thu hồi quyền"
                variant="danger"
                size="sm"
                onPress={() => confirmRevoke(item)}
                loading={busyId === item.uid}
              />
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  tabsOuter: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  tabs: {
    flexDirection: 'row',
    width: '100%',
  },
  tab: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderColor: 'transparent',
  },
  tabOn: { borderColor: COLORS.primary },
  tabText: { color: COLORS.textMuted, fontWeight: '600', fontSize: 14 },
  tabTextOn: { color: COLORS.primary, fontWeight: '700' },
  listContent: { paddingVertical: SPACING.md, gap: SPACING.sm },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  email: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  row: { flexDirection: 'row', gap: 10 },
});
