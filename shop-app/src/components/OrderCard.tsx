import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Order } from '../types';
import { ORDER_STATUS } from '../utils/orderStatus';
import { formatPrice, formatDateTime } from '../utils/format';
import { CARD_SHADOW, COLORS, RADIUS, SPACING } from '../theme';

type Props = { order: Order; viewer: 'buyer' | 'seller'; children?: React.ReactNode };

export default function OrderCard({ order, viewer, children }: Props) {
  const st = ORDER_STATUS[order.status];
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View>
          <Text style={styles.code}>Đơn #{order.id.slice(-6).toUpperCase()}</Text>
          <Text style={styles.date}>{formatDateTime(order.createdAt)}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: st.bg }]}>
          <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
        </View>
      </View>

      <View style={styles.metaBox}>
        {viewer === 'buyer' ? (
          <Text style={styles.meta}>Người bán: <Text style={styles.metaStrong}>{order.sellerName}</Text></Text>
        ) : (
          <>
            <Text style={styles.meta}>
              Khách hàng: <Text style={styles.metaStrong}>{order.buyerName}</Text> · {order.phone}
            </Text>
            <Text style={styles.meta}>Địa chỉ: {order.address}</Text>
          </>
        )}
        {!!order.note && <Text style={styles.meta}>Ghi chú: {order.note}</Text>}
      </View>

      <View style={styles.items}>
        {order.items.map((it, i) => (
          <View key={i} style={styles.itemRow}>
            <Text style={styles.itemName} numberOfLines={2}>{it.name}</Text>
            <Text style={styles.qty}>×{it.qty}</Text>
            <Text style={styles.price}>{formatPrice(it.price * it.qty)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Tổng thanh toán (COD)</Text>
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
    ...CARD_SHADOW,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  code: {
    fontWeight: '700',
    fontSize: 16,
    color: COLORS.text,
  },
  date: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontWeight: '700',
    fontSize: 12,
  },
  metaBox: {
    marginTop: SPACING.sm,
    gap: 3,
  },
  meta: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  metaStrong: {
    fontWeight: '600',
    color: COLORS.text,
  },
  items: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  qty: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  price: {
    fontWeight: '600',
    color: COLORS.text,
    fontVariant: ['tabular-nums'],
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderColor: COLORS.surfaceMuted,
  },
  totalLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  total: {
    color: COLORS.price,
    fontWeight: '700',
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    marginTop: SPACING.sm,
  },
});
