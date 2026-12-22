import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { listenSellerOrders } from '../../service/orderService';
import { formatPrice } from '../../utils/format';
import { Order } from '../../types';
import EmptyState from '../../components/EmptyState';
import { DailyRevenueChart, RevenueShareBar } from '../../components/StatCharts';
import { COLORS, RADIUS, SPACING, TYPO } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function SellerStatsScreen() {
  const { user, role } = useAuth();
  const { gutter } = useResponsive();
  const [orders, setOrders] = useState<Order[]>([]);
  const uid = user?.uid;
  const allowed = can.manageProduct(role);

  useEffect(() => {
    if (!uid || !allowed) return;
    return listenSellerOrders(uid, setOrders);
  }, [uid, allowed]);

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
    const revenue = sold.reduce((s, o) => s + o.total, 0);
    return {
      revenue,
      orderCount: sold.length,
      itemCount: products.reduce((s, p) => s + p.qty, 0),
      pending: orders.filter((o) => o.status === 'pending').length,
      avgOrder: sold.length ? revenue / sold.length : 0,
      products,
      maxQty: products[0]?.qty ?? 1,
    };
  }, [orders]);

  if (!user || !allowed) return null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { maxWidth: 820, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
      ]}
    >
      <View style={styles.head}>
        <Text style={styles.eyebrow}>Kênh người bán</Text>
        <Text style={styles.title}>Thống kê</Text>
      </View>

      {/* Số liệu chính: một hero + hàng hairline, không phải lưới 4 thẻ bằng nhau */}
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Doanh thu đã bán</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatPrice(stats.revenue)}
        </Text>
        <Text style={styles.heroMeta}>
          trên {stats.orderCount} đơn · trung bình {formatPrice(stats.avgOrder)}/đơn
        </Text>
      </View>

      <View style={styles.metrics}>
        <Metric icon="bag-check-outline" label="Sản phẩm bán ra" value={String(stats.itemCount)} />
        <View style={styles.metricDivider} />
        <Metric icon="time-outline" label="Đơn chờ xử lý" value={String(stats.pending)} accent />
      </View>

      <DailyRevenueChart orders={orders} />

      {stats.products.length > 0 && <RevenueShareBar products={stats.products} />}

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Mặt hàng bán chạy</Text>
        {stats.products.length > 0 && (
          <Text style={styles.sectionMeta}>{stats.products.length} mặt hàng</Text>
        )}
      </View>

      {stats.products.length === 0 ? (
        <EmptyState
          icon="bar-chart-outline"
          title="Chưa bán được mặt hàng nào"
          subtitle="Doanh thu và xếp hạng sẽ tự cập nhật khi có đơn hàng."
        />
      ) : (
        <View style={styles.rankList}>
          {stats.products.map((p, i) => (
            <View key={p.id} style={[styles.rankRow, i === 0 && styles.rankRowFirst]}>
              <Text style={styles.rankIndex}>{String(i + 1).padStart(2, '0')}</Text>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.rankName} numberOfLines={2}>{p.name}</Text>
                <View style={styles.barBg}>
                  <View
                    style={[
                      styles.bar,
                      { width: `${Math.max((p.qty / stats.maxQty) * 100, 3)}%` },
                    ]}
                  />
                </View>
              </View>
              <View style={styles.rankNumbers}>
                <Text style={styles.rankQty}>{p.qty} đã bán</Text>
                <Text style={styles.rankRevenue}>{formatPrice(p.revenue)}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function Metric({
  icon,
  label,
  value,
  accent,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <View style={styles.metric}>
      <Ionicons name={icon} size={15} color={accent ? COLORS.warning : COLORS.textMuted} />
      <View style={{ flex: 1 }}>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={[styles.metricValue, accent && { color: COLORS.warning }]}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingTop: SPACING.lg, paddingBottom: 40 },
  head: { paddingHorizontal: 2, marginBottom: SPACING.md },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  title: { ...TYPO.display, fontSize: 24 },
  hero: {
    backgroundColor: COLORS.text,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: 4,
  },
  heroLabel: { ...TYPO.sectionLabel, color: 'rgba(255,255,255,0.62)' },
  heroValue: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -1,
    color: COLORS.white,
    ...TYPO.numeric,
  },
  heroMeta: { fontSize: 12, color: 'rgba(255,255,255,0.62)', marginTop: 2 },
  metrics: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: SPACING.md,
    paddingVertical: SPACING.md,
  },
  metric: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: SPACING.lg },
  metricDivider: { width: 1, backgroundColor: COLORS.border },
  metricLabel: { ...TYPO.meta, fontSize: 11.5 },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 1,
    letterSpacing: -0.4,
    ...TYPO.numeric,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: SPACING.xxl,
    marginBottom: SPACING.sm,
    paddingHorizontal: 2,
  },
  sectionTitle: { ...TYPO.title, fontSize: 16 },
  sectionMeta: { ...TYPO.meta, fontSize: 11.5 },
  rankList: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  rankRowFirst: { borderTopWidth: 0 },
  rankIndex: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
    minWidth: 20,
    ...TYPO.numeric,
  },
  rankName: { ...TYPO.body, fontSize: 13.5, fontWeight: '600', letterSpacing: -0.1 },
  barBg: { height: 5, backgroundColor: COLORS.surfaceMuted, borderRadius: 3, overflow: 'hidden' },
  bar: { height: 5, backgroundColor: COLORS.primary, borderRadius: 3 },
  rankNumbers: { alignItems: 'flex-end', gap: 2, minWidth: 84 },
  rankQty: { ...TYPO.meta, fontSize: 11.5, fontWeight: '600' },
  rankRevenue: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.2,
    ...TYPO.numeric,
  },
});
