import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, FlatList, Alert, StyleSheet, Text } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { listenBuyerOrders, updateOrderStatus } from '../../service/orderService';
import { ORDER_STATUS, STATUS_ORDER } from '../../utils/orderStatus';
import OrderCard from '../../components/OrderCard';
import FilterTabs from '../../components/FilterTabs';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { Reveal } from '../../components/animations';
import { Order } from '../../types';
import { COLORS, LAYOUT, SPACING, TYPO } from '../../theme';
import { useResponsive } from '../../utils/responsive';
import { useIncrementalList } from '../../utils/useIncrementalList';

export default function MyOrdersScreen({ route, navigation }: any) {
  const { user } = useAuth();
  const { gutter } = useResponsive();
  const [orders, setOrders] = useState<Order[]>([]);
  const [userTab, setUserTab] = useState('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const listRef = useRef<FlatList<Order>>(null);
  const uid = user?.uid;
  const focusOrderId: string | undefined = route.params?.focusOrderId;

  useEffect(() => {
    if (!uid) return;
    return listenBuyerOrders(uid, (list) => {
      setOrders(list);
      setLoaded(true);
    });
  }, [uid]);

  // Mở từ thông báo thì ưu tiên tab chứa đơn đó
  const focused = focusOrderId ? orders.find((o) => o.id === focusOrderId) : undefined;
  const tab = focused ? focused.status : userTab;
  const data = tab === 'all' ? orders : orders.filter((o) => o.status === tab);
  const focusIndex = focused ? data.findIndex((o) => o.id === focused.id) : -1;

  // Tải dần danh sách theo cuộn; đổi tab thì quay về trang đầu.
  const { visible, hasMore, loadMore } = useIncrementalList(data, 10, tab);

  const tabs = useMemo(
    () => [
      { key: 'all', label: 'Tất cả', count: orders.length },
      ...STATUS_ORDER.map((s) => ({
        key: s,
        label: ORDER_STATUS[s].label,
        count: orders.filter((o) => o.status === s).length,
      })),
    ],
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

  if (!user) return null;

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
      <View style={[styles.header, { maxWidth: LAYOUT.maxFeed, paddingHorizontal: gutter }]}>
        <Text style={styles.eyebrow}>Tài khoản</Text>
        <Text style={styles.title}>Đơn mua</Text>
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
            listRef.current?.scrollToOffset({ offset: index * 240, animated: true });
          }}
          contentContainerStyle={[
            styles.listContent,
            { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
          ]}
          ListEmptyComponent={
            <EmptyState
              icon="bag-outline"
              title={orders.length === 0 ? 'Chưa có đơn hàng' : 'Không có đơn ở mục này'}
              subtitle={
                orders.length === 0
                  ? 'Đơn bạn đặt sẽ xuất hiện ở đây kèm trạng thái giao hàng.'
                  : 'Chọn tab khác để xem các đơn còn lại.'
              }
            />
          }
          renderItem={({ item, index }) => (
            <Reveal index={index}>
              <OrderCard order={item} viewer="buyer" highlight={item.id === highlight}>
                {item.status === 'shipping' && (
                  <AppButton
                    title="Đã nhận hàng"
                    icon="checkmark-done-outline"
                    size="sm"
                    onPress={() => received(item)}
                    loading={busy === item.id}
                  />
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
});
