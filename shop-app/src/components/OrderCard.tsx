import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Order, OrderStatus } from '../types';
import { ORDER_STATUS } from '../utils/orderStatus';
import { formatPrice, formatDateTime } from '../utils/format';
import { COLORS, RADIUS, SPACING, TYPO } from '../theme';

type Props = {
  order: Order;
  viewer: 'buyer' | 'seller';
  children?: React.ReactNode;
  highlight?: boolean;
};

const STEPS: { key: OrderStatus; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'pending', label: 'Đặt hàng', icon: 'checkmark' },
  { key: 'shipping', label: 'Đang giao', icon: 'bicycle-outline' },
  { key: 'done', label: 'Hoàn tất', icon: 'checkmark-done' },
];

function TimeLine({ order }: { order: Order }) {
  const cancelled = order.status === 'cancelled';
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];

  const at = (status: OrderStatus) => {
    const found = history.find((h) => h.status === status);
    if (found) return found.at;
    if (status === 'pending') return order.createdAt;
    if (status === order.status) return order.updatedAt;
    return null;
  };

  const reached = (status: OrderStatus) => {
    if (cancelled) return status === 'pending';
    if (order.status === 'done') return true;
    if (order.status === 'shipping') return status === 'pending' || status === 'shipping';
    return status === 'pending';
  };

  return (
    <View style={styles.timeline}>
      {STEPS.map((s, i) => {
        const done = reached(s.key);
        const stamp = at(s.key);
        const isLast = i === STEPS.length - 1;
        return (
          <View key={s.key} style={styles.step}>
            <View style={styles.stepCol}>
              <View style={[styles.dot, done && styles.dotOn]}>
                <Ionicons name={s.icon} size={11} color={done ? COLORS.white : COLORS.borderStrong} />
              </View>
              {!isLast && <View style={[styles.line, done && reached(STEPS[i + 1].key) && styles.lineOn]} />}
            </View>
            <View style={styles.stepBody}>
              <Text style={[styles.stepLabel, done && styles.stepLabelOn]}>{s.label}</Text>
              {!!stamp && <Text style={styles.stepTime}>{formatDateTime(stamp)}</Text>}
            </View>
          </View>
        );
      })}

      {cancelled && (
        <View style={styles.step}>
          <View style={styles.stepCol}>
            <View style={[styles.dot, { backgroundColor: COLORS.danger, borderColor: COLORS.danger }]}>
              <Ionicons name="close" size={11} color={COLORS.white} />
            </View>
          </View>
          <View style={styles.stepBody}>
            <Text style={[styles.stepLabel, { color: COLORS.danger }]}>Đã hủy</Text>
            {!!at('cancelled') && <Text style={styles.stepTime}>{formatDateTime(at('cancelled'))}</Text>}
          </View>
        </View>
      )}
    </View>
  );
}

export default function OrderCard({ order, viewer, children, highlight }: Props) {
  const st = ORDER_STATUS[order.status];

  return (
    <View style={[styles.card, highlight && styles.cardHighlight]}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={styles.code}>#{order.id.slice(-6).toUpperCase()}</Text>
          <Text style={styles.date}>{formatDateTime(order.createdAt)}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: st.bg }]}>
          <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
        </View>
      </View>

      <View style={styles.metaBox}>
        {viewer === 'buyer' ? (
          <Text style={styles.meta}>
            Người bán <Text style={styles.metaStrong}>{order.sellerName}</Text>
          </Text>
        ) : (
          <>
            <Text style={styles.meta}>
              <Text style={styles.metaStrong}>{order.buyerName}</Text> · {order.phone}
            </Text>
            <Text style={styles.meta}>{order.address}</Text>
          </>
        )}
        {!!order.note && <Text style={styles.meta}>Ghi chú: {order.note}</Text>}
      </View>

      <View style={styles.items}>
        {order.items.map((it, i) => (
          <View key={i} style={styles.itemRow}>
            <Text style={styles.qty}>{it.qty}×</Text>
            <Text style={styles.itemName} numberOfLines={2}>{it.name}</Text>
            <Text style={styles.price}>{formatPrice(it.price * it.qty)}</Text>
          </View>
        ))}
      </View>

      <TimeLine order={order} />

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Tổng · COD</Text>
        <Text style={styles.total}>{formatPrice(order.total)}</Text>
      </View>

      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHighlight: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceTint,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  code: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.2,
    ...TYPO.numeric,
  },
  date: { ...TYPO.meta, fontSize: 11.5, marginTop: 2 },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  badgeText: { fontWeight: '700', fontSize: 11.5 },
  metaBox: { marginTop: SPACING.sm + 2, gap: 2 },
  meta: { ...TYPO.meta, fontSize: 12.5, lineHeight: 18 },
  metaStrong: { fontWeight: '700', color: COLORS.text },
  items: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    gap: 7,
  },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  qty: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    minWidth: 22,
    ...TYPO.numeric,
  },
  itemName: { flex: 1, fontSize: 13.5, color: COLORS.text, lineHeight: 19 },
  price: { fontWeight: '700', color: COLORS.text, fontSize: 13.5, ...TYPO.numeric },
  timeline: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  step: { flexDirection: 'row', gap: 10 },
  stepCol: { alignItems: 'center', width: 20 },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { backgroundColor: COLORS.text, borderColor: COLORS.text },
  line: { width: 1.5, flex: 1, minHeight: 14, backgroundColor: COLORS.border },
  lineOn: { backgroundColor: COLORS.text },
  stepBody: { flex: 1, minHeight: 28, paddingBottom: 8 },
  stepLabel: { fontSize: 12.5, fontWeight: '600', color: COLORS.textMuted },
  stepLabelOn: { color: COLORS.text, fontWeight: '700' },
  stepTime: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  totalLabel: { ...TYPO.sectionLabel, fontSize: 10 },
  total: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 18,
    letterSpacing: -0.4,
    ...TYPO.numeric,
  },
  actions: { marginTop: SPACING.sm },
});
