import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Order } from '../types';
import { formatPrice } from '../utils/format';
import { COLORS, RADIUS, SPACING, TYPO } from '../theme';

// ---- helpers ------------------------------------------------------------

function toMillis(ts: any): number {
  if (!ts) return NaN;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts === 'number') return ts;
  if (typeof ts?.seconds === 'number') return ts.seconds * 1000;
  return NaN;
}

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function dayLabel(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Rút gọn số tiền cho trục/nhãn: 1,2 tr · 850k */
function compactPrice(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace('.0', '')} tỷ`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace('.0', '')} tr`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
}

// ---- Biểu đồ cột doanh thu theo ngày ------------------------------------

const RANGES = [7, 14, 30] as const;

export function DailyRevenueChart({ orders }: { orders: Order[] }) {
  const [range, setRange] = useState<number>(14);
  const [selected, setSelected] = useState<number | null>(null);

  const days = useMemo(() => {
    const sold = orders.filter((o) => o.status === 'shipping' || o.status === 'done');
    const today = startOfDay(Date.now());
    const buckets = Array.from({ length: range }, (_, i) => {
      const start = today - (range - 1 - i) * 86400000;
      return { start, revenue: 0, orders: 0 };
    });
    sold.forEach((o) => {
      const ms = toMillis(o.createdAt);
      if (Number.isNaN(ms)) return;
      const idx = Math.floor((startOfDay(ms) - buckets[0].start) / 86400000);
      if (idx >= 0 && idx < buckets.length) {
        buckets[idx].revenue += o.total;
        buckets[idx].orders += 1;
      }
    });
    return buckets;
  }, [orders, range]);

  const max = Math.max(...days.map((d) => d.revenue), 1);
  const total = days.reduce((s, d) => s + d.revenue, 0);
  const totalOrders = days.reduce((s, d) => s + d.orders, 0);
  const sel = selected !== null ? days[selected] : null;
  const labelEvery = range <= 7 ? 1 : range <= 14 ? 2 : 5;

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Doanh thu theo ngày</Text>
        <View style={styles.rangeRow}>
          {RANGES.map((r) => (
            <Pressable
              key={r}
              onPress={() => {
                setRange(r);
                setSelected(null);
              }}
              style={[styles.rangePill, range === r && styles.rangePillOn]}
            >
              <Text style={[styles.rangeText, range === r && styles.rangeTextOn]}>{r} ngày</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.valueHead}>
        {sel ? (
          <>
            <Text style={styles.valueBig}>{formatPrice(sel.revenue)}</Text>
            <Text style={styles.valueMeta}>
              {dayLabel(sel.start)} · {sel.orders} đơn
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.valueBig}>{formatPrice(total)}</Text>
            <Text style={styles.valueMeta}>
              tổng {range} ngày · {totalOrders} đơn
            </Text>
          </>
        )}
      </View>

      <View style={styles.plot}>
        {days.map((d, i) => {
          const h = d.revenue > 0 ? Math.max((d.revenue / max) * 100, 4) : 0;
          const on = selected === i;
          return (
            <Pressable
              key={d.start}
              onPress={() => setSelected(on ? null : i)}
              style={styles.barSlot}
            >
              {d.revenue > 0 && (on || d.revenue === max) && (
                <Text style={[styles.barValue, on && styles.barValueOn]} numberOfLines={1}>
                  {compactPrice(d.revenue)}
                </Text>
              )}
              <View
                style={[
                  styles.bar,
                  d.revenue === 0 && styles.barZero,
                  on && styles.barOn,
                  { height: d.revenue > 0 ? `${h}%` : 3 },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.baseline} />

      <View style={styles.labelRow}>
        {days.map((d, i) => (
          <View key={d.start} style={styles.labelSlot}>
            {i % labelEvery === 0 && <Text style={styles.labelText}>{dayLabel(d.start)}</Text>}
          </View>
        ))}
      </View>
    </View>
  );
}

// ---- Tỷ trọng doanh thu theo mặt hàng -----------------------------------

const SHARE_COLORS = ['#2A5BD7', '#4A74DF', '#6E8FE7', '#93ABEE', '#B9C9F5'];
const OTHER_COLOR = '#D9E1F0';

export function RevenueShareBar({
  products,
}: {
  products: { id: string; name: string; revenue: number }[];
}) {
  const { segments, total } = useMemo(() => {
    const sorted = [...products].sort((a, b) => b.revenue - a.revenue);
    const top = sorted.slice(0, 5).map((p, i) => ({
      id: p.id,
      name: p.name,
      revenue: p.revenue,
      color: SHARE_COLORS[i % SHARE_COLORS.length],
    }));
    const rest = sorted.slice(5);
    const segs = [...top];
    if (rest.length > 0) {
      segs.push({
        id: '__other__',
        name: `${rest.length} mặt hàng khác`,
        revenue: rest.reduce((s, p) => s + p.revenue, 0),
        color: OTHER_COLOR,
      });
    }
    return { segments: segs, total: products.reduce((s, p) => s + p.revenue, 0) || 1 };
  }, [products]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Tỷ trọng doanh thu</Text>
        <Text style={styles.cardMeta}>theo mặt hàng</Text>
      </View>

      <View style={styles.shareBar}>
        {segments.map((s) => (
          <View
            key={s.id}
            style={{
              flex: Math.max(s.revenue / total, 0.015),
              backgroundColor: s.color,
              marginRight: 2,
              borderRadius: 3,
            }}
          />
        ))}
      </View>

      <View style={styles.legend}>
        {segments.map((s) => (
          <View key={s.id} style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: s.color }]} />
            <Text style={styles.legendName} numberOfLines={1}>
              {s.name}
            </Text>
            <Text style={styles.legendPct}>
              {Math.round((s.revenue / total) * 100)}%
            </Text>
            <Text style={styles.legendValue}>{formatPrice(s.revenue)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ---- styles -------------------------------------------------------------

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginVertical: SPACING.md,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    gap: 8,
  },
  cardTitle: { ...TYPO.title, fontSize: 15 },
  cardMeta: { ...TYPO.meta, fontSize: 11.5 },
  rangeRow: { flexDirection: 'row', gap: 4 },
  rangePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
  },
  rangePillOn: { backgroundColor: COLORS.text },
  rangeText: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  rangeTextOn: { color: COLORS.white },
  valueHead: { marginBottom: SPACING.md, gap: 1 },
  valueBig: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: COLORS.text,
    ...TYPO.numeric,
  },
  valueMeta: { ...TYPO.meta, fontSize: 11.5 },
  plot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 128,
    gap: 3,
  },
  barSlot: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 26,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: COLORS.primary,
  },
  barOn: { backgroundColor: COLORS.text },
  barZero: { backgroundColor: COLORS.border },
  barValue: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginBottom: 3,
    ...TYPO.numeric,
  },
  barValueOn: { color: COLORS.text },
  baseline: { height: 1, backgroundColor: COLORS.border, marginTop: 0 },
  labelRow: {
    flexDirection: 'row',
    marginTop: 5,
  },
  labelSlot: { flex: 1, alignItems: 'center' },
  labelText: { fontSize: 9.5, fontWeight: '600', color: COLORS.textMuted, ...TYPO.numeric },
  shareBar: {
    flexDirection: 'row',
    height: 14,
    marginBottom: SPACING.md,
  },
  legend: { gap: 8 },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendName: { flex: 1, fontSize: 12.5, fontWeight: '600', color: COLORS.text },
  legendPct: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
    minWidth: 38,
    textAlign: 'right',
    ...TYPO.numeric,
  },
  legendValue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.text,
    minWidth: 92,
    textAlign: 'right',
    ...TYPO.numeric,
  },
});
