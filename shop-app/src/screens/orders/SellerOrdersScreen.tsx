import React, { useEffect, useState } from 'react';
import { View, FlatList, Text, Alert, StyleSheet } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { listenSellerOrders, updateOrderStatus } from '../../service/orderService';
import { ORDER_STATUS, STATUS_ORDER } from '../../utils/orderStatus';
import OrderCard from '../../components/OrderCard';
import FilterTabs from '../../components/FilterTabs';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import { Order, OrderStatus } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function SellerOrdersScreen() {
  const { user, role } = useAuth();
  const { gutter } = useResponsive();
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<string>('pending');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !can.manageProduct(role)) return;
    return listenSellerOrders(user.uid, setOrders);
  }, [user?.uid, role]);

  if (!user || !can.manageProduct(role)) return null;

  const tabs = STATUS_ORDER.map((s) => ({
    key: s,
    label: ORDER_STATUS[s].label,
    count: orders.filter((o) => o.status === s).length,
  }));
  const data = orders.filter((o) => o.status === tab);

  const change = async (o: Order, status: OrderStatus) => {
    try {
      setBusy(o.id);
      await updateOrderStatus(o, status, user);
    } catch (e: any) {
      Alert.alert('Lỗi', e.message);
    } finally {
      setBusy(null);
    }
  };

  const confirmReject = (o: Order) =>
    Alert.alert('Từ chối đơn hàng', 'Đơn sẽ bị hủy và số lượng được hoàn lại kho.', [
      { text: 'Quay lại', style: 'cancel' },
      { text: 'Từ chối', style: 'destructive', onPress: () => change(o, 'cancelled') },
    ]);

  return (
    <View style={styles.screen}>
      <FilterTabs tabs={tabs} active={tab} onChange={setTab} maxWidth={LAYOUT.maxFeed} />
      <FlatList
        data={data}
        keyExtractor={(o) => o.id}
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={[
          styles.listContent,
          { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
        ]}
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title="Không có đơn hàng nào ở mục này"
            subtitle="Đơn hàng mới từ khách hàng sẽ xuất hiện tại đây để bạn xử lý."
          />
        }
        renderItem={({ item }) => (
          <OrderCard order={item} viewer="seller">
            {item.status === 'pending' && (
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    title="Đã đi đơn"
                    icon="send-outline"
                    size="sm"
                    onPress={() => change(item, 'shipping')}
                    loading={busy === item.id}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    title="Từ chối"
                    variant="outline"
                    size="sm"
                    onPress={() => confirmReject(item)}
                    disabled={busy === item.id}
                  />
                </View>
              </View>
            )}
            {item.status === 'shipping' && (
              <View style={styles.waitBox}>
                <Text style={styles.wait}>Đang giao · Chờ người mua xác nhận đã nhận hàng</Text>
              </View>
            )}
          </OrderCard>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { paddingVertical: SPACING.md, paddingBottom: 32 },
  row: { flexDirection: 'row', gap: 10 },
  waitBox: {
    marginTop: 6,
    backgroundColor: COLORS.primaryLight,
    padding: 10,
    borderRadius: RADIUS.sm,
  },
  wait: { color: COLORS.primaryHover, fontSize: 13, fontWeight: '600' },
});
