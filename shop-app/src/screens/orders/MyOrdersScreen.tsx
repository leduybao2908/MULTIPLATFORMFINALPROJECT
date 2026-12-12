import React, { useEffect, useState } from 'react';
import { View, FlatList, Alert, StyleSheet } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { listenBuyerOrders, updateOrderStatus } from '../../service/orderService';
import { ORDER_STATUS, STATUS_ORDER } from '../../utils/orderStatus';
import OrderCard from '../../components/OrderCard';
import FilterTabs from '../../components/FilterTabs';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import { Order } from '../../types';
import { COLORS, LAYOUT, SPACING } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function MyOrdersScreen() {
  const { user } = useAuth();
  const { gutter } = useResponsive();
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState('all');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return listenBuyerOrders(user.uid, setOrders);
  }, [user?.uid]);

  if (!user) return null;

  const tabs = [
    { key: 'all', label: 'Tất cả', count: orders.length },
    ...STATUS_ORDER.map((s) => ({
      key: s,
      label: ORDER_STATUS[s].label,
      count: orders.filter((o) => o.status === s).length,
    })),
  ];
  const data = tab === 'all' ? orders : orders.filter((o) => o.status === tab);

  const received = async (o: Order) => {
    try {
      setBusy(o.id);
      await updateOrderStatus(o, 'done', user);
    } catch (e: any) {
      Alert.alert('Lỗi', e.message);
    } finally {
      setBusy(null);
    }
  };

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
            icon="bag-outline"
            title="Chưa có đơn hàng nào"
            subtitle="Các đơn hàng bạn đã đặt sẽ được cập nhật trạng thái tại đây."
          />
        }
        renderItem={({ item }) => (
          <OrderCard order={item} viewer="buyer">
            {item.status === 'shipping' && (
              <AppButton
                title="Đã nhận hàng"
                icon="checkmark-done-outline"
                onPress={() => received(item)}
                loading={busy === item.id}
              />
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
});
