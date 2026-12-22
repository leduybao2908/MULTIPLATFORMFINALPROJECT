import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, FlatList, Text, Alert, StyleSheet } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { listenSellerOrders, updateOrderStatus } from '../../service/orderService';
import { ORDER_STATUS, STATUS_ORDER } from '../../utils/orderStatus';
import OrderCard from '../../components/OrderCard';
import FilterTabs from '../../components/FilterTabs';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { Reveal } from '../../components/animations';
import { Order, OrderStatus } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO } from '../../theme';
import { useResponsive } from '../../utils/responsive';
import { useIncrementalList } from '../../utils/useIncrementalList';

export default function SellerOrdersScreen({ route, navigation }: any) {
  const { user, role } = useAuth();
  const { gutter } = useResponsive();
  const [orders, setOrders] = useState<Order[]>([]);
  const [userTab, setUserTab] = useState<string>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const listRef = useRef<FlatList<Order>>(null);
  const uid = user?.uid;
  const allowed = can.manageProduct(role);
  const focusOrderId: string | undefined = route.params?.focusOrderId;

  useEffect(() => {
    if (!uid || !allowed) return;
    return listenSellerOrders(uid, (list) => {
      setOrders(list);
      setLoaded(true);
    });
  }, [uid, allowed]);

  // Mở từ thông báo thì ưu tiên tab chứa đơn đó
  const focused = focusOrderId ? orders.find((o) => o.id === focusOrderId) : undefined;
  const tab = focused ? focused.status : userTab;
  const data = orders.filter((o) => o.status === tab);
  const focusIndex = focused ? data.findIndex((o) => o.id === focused.id) : -1;

  // Tải dần theo cuộn; đổi tab thì quay về trang đầu.
  const { visible, hasMore, loadMore } = useIncrementalList(data, 10, tab);

  const tabs = useMemo(
    () =>
      STATUS_ORDER.map((s) => ({
        key: s,
        label: ORDER_STATUS[s].label,
        count: orders.filter((o) => o.status === s).length,
      })),
    [orders]
  );

  useEffect(() => {
    if (!focusOrderId || focusIndex < 0) return;
    const scroll = setTimeout(() => {
      setHighlight(focusOrderId);
      listRef.current?.scrollToIndex({ index: focusIndex, animated: true, viewPosition: 0.15 });
      navigation.setParams({ focusOrderId: undefined });
    }, 160);
    const clear = setTimeout(() => setHighlight(null), 3400);
    return () => {
      clearTimeout(scroll);
      clearTimeout(clear);
    };
  }, [focusOrderId, focusIndex, navigation]);

  if (!user || !allowed) return null;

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
      <View style={[styles.header, { maxWidth: LAYOUT.maxFeed, paddingHorizontal: gutter }]}>
        <Text style={styles.eyebrow}>Kênh người bán</Text>
        <Text style={styles.title}>Đơn bán</Text>
      </View>

      <FilterTabs
        tabs={tabs}
        active={tab}
        onChange={(key) => {
          setUserTab(key);
          if (focusOrderId) navigation.setParams({ focusOrderId: undefined });
        }}
        maxWidth={LAYOUT.maxFeed}
      />

      {!loaded ? (
        <View style={[styles.skeleton, { paddingHorizontal: gutter }]}>
          <SkeletonCard rows={3} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={visible}
          keyExtractor={(o) => o.id}
          style={{ flex: 1, width: '100%' }}
          onEndReached={hasMore ? loadMore : undefined}
          onEndReachedThreshold={0.4}
          initialNumToRender={6}
          windowSize={7}
          onScrollToIndexFailed={({ index }) => {
            listRef.current?.scrollToOffset({ offset: index * 280, animated: true });
          }}
          contentContainerStyle={[
            styles.listContent,
            { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
          ]}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title="Không có đơn ở mục này"
              subtitle="Đơn mới từ khách sẽ xuất hiện ở tab Chờ xác nhận."
            />
          }
          renderItem={({ item, index }) => (
            <Reveal index={index}>
              <OrderCard order={item} viewer="seller" highlight={item.id === highlight}>
                {item.status === 'pending' && (
                  <View style={styles.row}>
                    <AppButton
                      title="Đã đi đơn"
                      icon="send-outline"
                      size="sm"
                      onPress={() => change(item, 'shipping')}
                      loading={busy === item.id}
                      style={{ flex: 1 }}
                    />
                    <AppButton
                      title="Từ chối"
                      variant="ghost"
                      size="sm"
                      onPress={() => confirmReject(item)}
                      disabled={busy === item.id}
                      style={{ flex: 1 }}
                    />
                  </View>
                )}
                {item.status === 'shipping' && (
                  <View style={styles.waitBox}>
                    <Text style={styles.wait}>Đang giao · chờ người mua xác nhận</Text>
                  </View>
                )}
              </OrderCard>
            </Reveal>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: { width: '100%', alignSelf: 'center', paddingTop: SPACING.lg, paddingBottom: SPACING.md },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  title: { ...TYPO.display, fontSize: 24 },
  skeleton: { flex: 1, width: '100%', maxWidth: LAYOUT.maxFeed, alignSelf: 'center' },
  listContent: { paddingVertical: SPACING.md, paddingBottom: 36 },
  row: { flexDirection: 'row', gap: 8 },
  waitBox: {
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
  },
  wait: { ...TYPO.meta, fontSize: 12, fontWeight: '600', color: COLORS.primaryHover },
});
