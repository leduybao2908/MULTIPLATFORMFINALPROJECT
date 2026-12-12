import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { listenSellerOrders } from '../../service/orderService';
import { formatPrice } from '../../utils/format';
import { Order } from '../../types';
import EmptyState from '../../components/EmptyState';
import { CARD_SHADOW, COLORS, RADIUS, SPACING } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function SellerStatsScreen() {
  const { user, role } = useAuth();
  const { isTablet, gutter } = useResponsive();
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!user || !can.manageProduct(role)) return;
    return listenSellerOrders(user.uid, setOrders);
  }, [user?.uid, role]);

  const stats = useMemo(() => {
    const sold = orders.filter((o) => o.status === 'shipping' || o.status === 'done');
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    sold.forEach((o) =>
      o.items.forEach((it) => {
        const cur = map.get(it.productId) ?? { name: it.name, qty: 0, revenue: 0 };
        cur.qty += it.qty;
        cur.revenue += it.price * it.qty;
        map.set(it.productId, cur);
      })
    );
    const products = [...map.entries()]
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.qty - a.qty);
    return {
      revenue: sold.reduce((s, o) => s + o.total, 0),
      orderCount: sold.length,
      itemCount: products.reduce((s, p) => s + p.qty, 0),
      pending: orders.filter((o) => o.status === 'pending').length,
      products,
      maxQty: products[0]?.qty ?? 1,
    };
  }, [orders]);

  if (!user || !can.manageProduct(role)) return null;

  const cardWidth = isTablet ? '23.5%' : '48%';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { maxWidth: 920, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
      ]}
    >
      <View style={styles.grid}>
        <Card label="Doanh thu" value={formatPrice(stats.revenue)} color={COLORS.price} width={cardWidth} />
        <Card label="Đơn đã bán" value={String(stats.orderCount)} color={COLORS.primary} width={cardWidth} />
        <Card label="Sản phẩm bán ra" value={String(stats.itemCount)} color={COLORS.success} width={cardWidth} />
        <Card label="Đơn chờ xử lý" value={String(stats.pending)} color={COLORS.warning} width={cardWidth} />
      </View>

      <Text style={styles.section}>Mặt hàng bán chạy</Text>
      {stats.products.length === 0 ? (
        <EmptyState
          icon="bar-chart-outline"
          title="Chưa bán được mặt hàng nào"
          subtitle="Số liệu doanh thu và xếp hạng sản phẩm sẽ tự động cập nhật khi có đơn hàng."
        />
      ) : (
        stats.products.map((p, i) => (
          <View key={p.id} style={styles.item}>
            <View style={styles.itemTop}>
              <View style={styles.rankBadge}>
                <Text style={styles.rank}>{i + 1}</Text>
              </View>
              <Text style={styles.itemName} numberOfLines={2}>{p.name}</Text>
              <Text style={styles.itemQty}>{p.qty} đã bán</Text>
            </View>
            <View style={styles.barBg}>
              <View style={[styles.bar, { width: `${Math.max((p.qty / stats.maxQty) * 100, 4)}%` }]} />
            </View>
            <Text style={styles.revenue}>Doanh thu: {formatPrice(p.revenue)}</Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function Card({
  label,
  value,
  color,
  width,
}: {
  label: string;
  value: string;
  color: string;
  width: `${number}%`;
}) {
  return (
    <View style={[styles.card, { width }]}>
      <Text style={styles.cardLabel}>{label}</Text>
      <Text style={[styles.cardValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingVertical: SPACING.lg, paddingBottom: 32 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  cardLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  cardValue: { fontSize: 22, fontWeight: '800', marginTop: 8, fontVariant: ['tabular-nums'] },
  section: { fontSize: 17, fontWeight: '700', color: COLORS.text, marginTop: 24, marginBottom: 10 },
  item: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rank: { fontWeight: '700', fontSize: 12, color: COLORS.primary },
  itemName: { flex: 1, fontWeight: '600', color: COLORS.text, fontSize: 14 },
  itemQty: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 13, fontVariant: ['tabular-nums'] },
  barBg: { height: 8, backgroundColor: COLORS.surfaceMuted, borderRadius: 4, marginTop: 10, overflow: 'hidden' },
  bar: { height: 8, backgroundColor: COLORS.primary, borderRadius: 4 },
  revenue: { color: COLORS.price, marginTop: 8, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
