import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { placeOrder, placeOrders } from '../../service/orderService';
import { listenProduct, listenProducts } from '../../service/productService';
import { listenCart, clearCart } from '../../service/cartService';
import { formatPrice } from '../../utils/format';
import { notify } from '../../utils/dialog';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import FadeImage from '../../components/FadeImage';
import PressableScale from '../../components/PressableScale';
import Pulse from '../../components/Pulse';
import { SkeletonCard } from '../../components/Skeleton';
import { FadeIn } from '../../components/animations';
import { Product } from '../../types';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

type Line = { productId: string; qty: number };

export default function CheckoutScreen({ route, navigation }: any) {
  const fromCart: boolean = !!route.params?.fromCart;
  const initial: Product | undefined = route.params?.product;
  const { user } = useAuth();
  const { gutter } = useResponsive();

  const [products, setProducts] = useState<Record<string, Product>>(
    initial ? { [initial.id]: initial } : {}
  );
  const [lines, setLines] = useState<Line[]>(
    initial ? [{ productId: initial.id, qty: 1 }] : []
  );
  const [ready, setReady] = useState(!fromCart);
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Mua ngay: luôn đồng bộ dữ liệu mới nhất của sản phẩm
  useEffect(() => {
    if (!initial) return;
    return listenProduct(initial.id, (p) => {
      if (p) setProducts((prev) => ({ ...prev, [p.id]: p }));
    });
  }, [initial?.id]);

  // Đặt từ giỏ: nạp giỏ + toàn bộ sản phẩm trong giỏ
  useEffect(() => {
    if (!fromCart || !user) return;
    let unsubProducts: (() => void) | undefined;

    unsubProducts = listenProducts((list) => {
      const map: Record<string, Product> = {};
      list.forEach((p) => {
        map[p.id] = p;
      });
      setProducts((prev) => ({ ...prev, ...map }));
    });

    const unsubCart = listenCart(user.uid, (items) => {
      setLines(items.map((it) => ({ productId: it.productId, qty: it.qty })));
      setReady(true);
    });

    return () => {
      unsubProducts?.();
      unsubCart();
    };
  }, [fromCart, user?.uid]);

  const rows = useMemo(
    () =>
      lines.map((l) => ({
        ...l,
        product: products[l.productId] ?? null,
      })),
    [lines, products]
  );

  const valid = rows.filter((r) => !!r.product && r.product.isActive && r.product.stock > 0);
  const total = valid.reduce(
    (s, r) => s + r.product!.price * Math.min(r.qty, r.product!.stock),
    0
  );
  const sellers = new Set(valid.map((r) => r.product!.sellerId));
  const itemCount = valid.reduce(
    (s, r) => s + Math.min(r.qty, r.product!.stock),
    0
  );
  const itemLabel = `${itemCount} sản phẩm`;

  if (!user) return null;

  const change = (productId: string, d: number) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.productId !== productId) return l;
        const max = Math.max(1, products[productId]?.stock ?? 1);
        return { ...l, qty: Math.min(Math.max(1, l.qty + d), max) };
      })
    );
  };

  const onSubmit = async () => {
    setError('');
    if (!valid.length) return setError('Không có sản phẩm hợp lệ để đặt');
    if (phone.trim().length < 9) return setError('Vui lòng nhập số điện thoại hợp lệ');
    if (!address.trim()) return setError('Vui lòng nhập địa chỉ nhận hàng');

    try {
      setLoading(true);
      const payloadLines = valid.map((r) => ({
        productId: r.productId,
        qty: Math.min(r.qty, r.product!.stock),
      }));

      if (fromCart) {
        await placeOrders({
          buyer: user,
          lines: payloadLines,
          address: address.trim(),
          phone: phone.trim(),
          note: note.trim(),
        });
        await clearCart(user.uid);
      } else {
        await placeOrder({
          buyer: user,
          product: valid[0].product!,
          qty: payloadLines[0].qty,
          address: address.trim(),
          phone: phone.trim(),
          note: note.trim(),
        });
      }

      navigation.popToTop();
      navigation.navigate('Account', { screen: 'MyOrders' });
      notify('Đặt hàng thành công', 'Đơn hàng đã được gửi tới người bán.');
    } catch (e: any) {
      setError(e.message);
      notify('Không đặt được hàng', e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!ready) {
    return (
      <View style={[styles.screen, { paddingHorizontal: gutter }]}>
        <View style={[styles.loadingWrap, { maxWidth: LAYOUT.maxForm }]}>
          <SkeletonCard rows={2} />
        </View>
      </View>
    );
  }

  if (!rows.length) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon="cart-outline"
          title="Không có sản phẩm để đặt"
          subtitle="Giỏ hàng của bạn đang trống hoặc sản phẩm đã bị gỡ."
          action={<AppButton title="Về giỏ hàng" onPress={() => navigation.goBack()} />}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { maxWidth: LAYOUT.maxForm, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {/* Danh sách sản phẩm */}
      <View style={styles.card}>
        {rows.map((r) => {
          const p = r.product;
          const gone = !p || !p.isActive;
          const soldOut = !!p && p.stock <= 0;
          return (
            <View key={r.productId} style={styles.prodRow}>
              {p?.images?.[0] ? (
                <FadeImage uri={p.images[0]} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.noImg]}>
                  <Ionicons name="cube-outline" size={22} color={COLORS.textMuted} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={2}>
                  {p?.name ?? 'Sản phẩm không còn tồn tại'}
                </Text>
                {!!p && <Text style={styles.meta}>Người bán: {p.sellerName}</Text>}
                {!!p && (
                  <Text style={styles.unitPrice}>
                    {formatPrice(p.price)} · {soldOut ? 'Hết hàng' : `Còn ${p.stock}`}
                  </Text>
                )}
                {gone && (
                  <Text style={styles.lineError}>Sản phẩm đã ngừng bán, sẽ bị bỏ khỏi đơn.</Text>
                )}
                {!gone && r.qty > (p?.stock ?? 0) && (
                  <Text style={styles.lineWarn}>Chỉ đặt được tối đa {p?.stock} sản phẩm.</Text>
                )}
              </View>

              {!gone && !soldOut && (
                <View style={styles.stepper}>
                  <PressableScale
                    style={({ hovered }: any) => [styles.stepBtn, webCursor, hovered && { backgroundColor: COLORS.border }]}
                    scaleTo={0.9}
                    onPress={() => change(r.productId, -1)}
                    accessibilityLabel="Giảm số lượng"
                  >
                    <Ionicons name="remove" size={16} color={COLORS.text} />
                  </PressableScale>
                  <Pulse trigger={r.qty} scale={1.16}>
                    <Text style={styles.qty}>{r.qty}</Text>
                  </Pulse>
                  <PressableScale
                    style={({ hovered }: any) => [styles.stepBtn, webCursor, hovered && { backgroundColor: COLORS.border }]}
                    scaleTo={0.9}
                    onPress={() => change(r.productId, 1)}
                    accessibilityLabel="Tăng số lượng"
                  >
                    <Ionicons name="add" size={16} color={COLORS.text} />
                  </PressableScale>
                </View>
              )}
            </View>
          );
        })}

        {fromCart && sellers.size > 1 && (
          <View style={styles.splitNote}>
            <Ionicons name="git-branch-outline" size={16} color={COLORS.primary} />
            <Text style={styles.splitText}>
              Đơn của bạn được tách thành {sellers.size} đơn theo từng người bán.
            </Text>
          </View>
        )}
      </View>

      {/* Thông tin giao hàng */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Thông tin nhận hàng</Text>
        <AppInput
          label="Số điện thoại"
          placeholder="Nhập số điện thoại liên hệ"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <AppInput
          label="Địa chỉ nhận hàng"
          placeholder="Số nhà, đường, phường/xã, quận/huyện..."
          value={address}
          onChangeText={setAddress}
          multiline
          style={{ minHeight: 76, textAlignVertical: 'top' }}
        />
        <AppInput
          label="Ghi chú (tùy chọn)"
          placeholder="Lời nhắn cho người bán"
          value={note}
          onChangeText={setNote}
        />
      </View>

      {/* Tổng thanh toán */}
      <View style={styles.summaryCard}>
        <FadeIn offset={6}>
        <View style={styles.totalRow}>
          <View>
            <Text style={styles.summaryLabel}>Tổng thanh toán</Text>
            <Text style={styles.summarySub}>
              {itemLabel} · {sellers.size} người bán
            </Text>
          </View>
          <Pulse trigger={total} scale={1.05}>
            <Text style={styles.total}>{formatPrice(total)}</Text>
          </Pulse>
        </View>
        </FadeIn>

        <View style={styles.codRow}>
          <Ionicons name="cash-outline" size={15} color={COLORS.success} />
          <Text style={styles.cod}>Thanh toán khi nhận hàng (COD)</Text>
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}

        <AppButton
          title="Xác nhận đặt hàng"
          icon="arrow-forward"
          onPress={onSubmit}
          loading={loading}
          disabled={!valid.length}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', backgroundColor: COLORS.bg },
  loadingWrap: { width: '100%', alignSelf: 'center', paddingTop: SPACING.lg },
  content: { paddingVertical: SPACING.lg, paddingBottom: 32, gap: SPACING.md },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  prodRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: COLORS.surfaceMuted,
  },
  thumb: { width: 64, height: 64, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceMuted },
  noImg: { alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  meta: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },
  unitPrice: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 4 },
  lineError: { color: COLORS.danger, fontSize: 12, marginTop: 4, fontWeight: '600' },
  lineWarn: { color: COLORS.warning, fontSize: 12, marginTop: 4, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qty: {
    fontSize: 15,
    fontWeight: '700',
    minWidth: 22,
    textAlign: 'center',
    color: COLORS.text,
    fontVariant: ['tabular-nums'],
  },
  splitNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
  },
  splitText: { flex: 1, color: COLORS.primaryHover, fontSize: 12, fontWeight: '600', lineHeight: 17 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { color: COLORS.price, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    ...CARD_SHADOW,
  },
  summaryLabel: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  summarySub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  label: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  codRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, marginBottom: 10 },
  cod: { color: COLORS.textSecondary, fontSize: 13 },
  error: {
    color: COLORS.danger,
    backgroundColor: COLORS.dangerLight,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '600',
  },
});
