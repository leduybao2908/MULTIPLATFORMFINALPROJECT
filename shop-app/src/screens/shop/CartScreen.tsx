import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Image, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listenCart, removeCartItem, setItemQty } from '../../service/cartService';
import { listenProducts } from '../../service/productService';
import { formatPrice } from '../../utils/format';
import { notify } from '../../utils/dialog';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { Reveal } from '../../components/animations';
import { CartItem, CartLine, Product } from '../../types';
import {
  COLORS,
  FLOATING_SHADOW,
  LAYOUT,
  RADIUS,
  SPACING,
  TYPO,
  webCursor,
} from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function CartScreen({ navigation }: any) {
  const { user } = useAuth();
  const { gutter, isTablet } = useResponsive();
  const [items, setItems] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    return listenCart(user.uid, (list) => {
      setItems(list);
      setLoading(false);
    });
  }, [user?.uid]);

  useEffect(() => listenProducts(setProducts, () => setLoading(false)), []);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const lines: CartLine[] = useMemo(
    () =>
      items.map((it) => ({
        productId: it.productId,
        qty: it.qty,
        product: byId.get(it.productId) ?? null,
      })),
    [items, byId]
  );

  const groups = useMemo(() => {
    const map = new Map<string, { sellerName: string; lines: CartLine[] }>();
    lines.forEach((l) => {
      const key = l.product?.sellerId ?? 'unknown';
      const name = l.product?.sellerName ?? 'Sản phẩm không còn tồn tại';
      const cur = map.get(key) ?? { sellerName: name, lines: [] };
      cur.lines.push(l);
      map.set(key, cur);
    });
    return [...map.entries()];
  }, [lines]);

  const valid = lines.filter((l) => l.product && l.product.isActive && l.product.stock > 0);
  const total = valid.reduce(
    (s, l) => s + l.product!.price * Math.min(l.qty, l.product!.stock),
    0
  );
  const itemCount = valid.reduce((s, l) => s + Math.min(l.qty, l.product!.stock), 0);

  if (!user) return null;

  const changeQty = async (l: CartLine, d: number) => {
    const max = Math.max(1, l.product?.stock ?? 1);
    const next = Math.min(Math.max(1, l.qty + d), max);
    if (next === l.qty) return;
    try {
      await setItemQty(user.uid, l.productId, next);
    } catch (e: any) {
      notify('Không cập nhật được', e.message);
    }
  };

  const remove = async (l: CartLine) => {
    try {
      await removeCartItem(user.uid, l.productId);
    } catch (e: any) {
      notify('Không xóa được', e.message);
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, { paddingHorizontal: gutter }]}>
        <View style={[styles.skeletonWrap, { maxWidth: LAYOUT.maxFeed }]}>
          <SkeletonCard rows={2} />
        </View>
      </View>
    );
  }

  if (!lines.length) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon="cart-outline"
          title="Giỏ hàng đang trống"
          subtitle="Thêm vài món bạn thích, đơn sẽ được tách riêng cho từng người bán."
          action={
            <AppButton
              title="Đi mua sắm"
              icon="storefront-outline"
              onPress={() => navigation.goBack()}
            />
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.content,
          {
            maxWidth: LAYOUT.maxFeed,
            width: '100%',
            alignSelf: 'center',
            paddingHorizontal: gutter,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <Text style={styles.pageTitle}>Giỏ hàng</Text>
          <Text style={styles.headerMeta}>{itemCount} sản phẩm</Text>
        </View>

        {groups.map(([sellerId, group], gIndex) => (
          <Reveal key={sellerId} index={gIndex}>
          <View style={styles.group}>
            <View style={styles.groupHead}>
              <Ionicons name="storefront-outline" size={14} color={COLORS.textSecondary} />
              <Text style={styles.groupName} numberOfLines={1}>
                {group.sellerName}
              </Text>
            </View>

            {group.lines.map((l, i) => {
              const p = l.product;
              const gone = !p || !p.isActive;
              const soldOut = !!p && p.stock <= 0;
              const overStock = !!p && l.qty > p.stock;

              return (
                <View
                  key={l.productId}
                  style={[styles.row, i === 0 && styles.rowFirst]}
                >
                  <View style={styles.thumbWrap}>
                    {p?.images?.[0] ? (
                      <Image source={{ uri: p.images[0] }} style={styles.thumb} />
                    ) : (
                      <View style={[styles.thumb, styles.noImg]}>
                        <Ionicons name="image-outline" size={20} color={COLORS.borderStrong} />
                      </View>
                    )}
                    {gone && (
                      <View style={styles.thumbOverlay}>
                        <Ionicons name="close" size={18} color={COLORS.white} />
                      </View>
                    )}
                  </View>

                  <View style={styles.rowBody}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name} numberOfLines={2}>
                        {p?.name ?? 'Sản phẩm không còn tồn tại'}
                      </Text>
                      <Pressable
                        onPress={() => remove(l)}
                        hitSlop={10}
                        style={({ hovered }: any) => [
                          styles.removeBtn,
                          webCursor,
                          hovered && { backgroundColor: COLORS.dangerLight },
                        ]}
                        accessibilityLabel="Xóa khỏi giỏ"
                      >
                        <Ionicons name="close" size={15} color={COLORS.textMuted} />
                      </Pressable>
                    </View>

                    {!!p && <Text style={styles.unitPrice}>{formatPrice(p.price)}</Text>}

                    {gone ? (
                      <Text style={styles.warnDanger}>Đã ngừng bán — xóa khỏi giỏ</Text>
                    ) : soldOut ? (
                      <Text style={styles.warnWarn}>Hết hàng, chưa thể đặt</Text>
                    ) : (
                      <View style={styles.rowFoot}>
                        {overStock && (
                          <Text style={styles.warnWarn}>Tối đa {p!.stock}</Text>
                        )}
                        <View style={styles.stepper}>
                          <Pressable
                            style={({ hovered, pressed }: any) => [
                              styles.stepBtn,
                              webCursor,
                              hovered && { backgroundColor: COLORS.surfaceMuted },
                              pressed && { transform: [{ scale: 0.94 }] },
                            ]}
                            onPress={() => changeQty(l, -1)}
                            accessibilityLabel="Giảm số lượng"
                          >
                            <Ionicons
                              name={l.qty <= 1 ? 'trash-outline' : 'remove'}
                              size={14}
                              color={l.qty <= 1 ? COLORS.danger : COLORS.text}
                            />
                          </Pressable>
                          <Text style={styles.qty}>{l.qty}</Text>
                          <Pressable
                            style={({ hovered, pressed }: any) => [
                              styles.stepBtn,
                              webCursor,
                              hovered && { backgroundColor: COLORS.surfaceMuted },
                              pressed && { transform: [{ scale: 0.94 }] },
                            ]}
                            onPress={() => changeQty(l, 1)}
                            accessibilityLabel="Tăng số lượng"
                          >
                            <Ionicons name="add" size={14} color={COLORS.text} />
                          </Pressable>
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
          </Reveal>
        ))}

        <View style={styles.splitNote}>
          <Ionicons name="git-branch-outline" size={15} color={COLORS.primary} />
          <Text style={styles.splitText}>
            Mỗi người bán được tách thành một đơn riêng để theo dõi vận chuyển.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footerWrap}>
        <View style={[styles.footer, { maxWidth: LAYOUT.maxFeed }, isTablet && styles.footerWide]}>
          <View>
            <Text style={styles.footerLabel}>Tạm tính · {itemCount} sản phẩm</Text>
            <Text style={styles.footerTotal}>{formatPrice(total)}</Text>
          </View>
          <AppButton
            title="Đặt hàng"
            icon="arrow-forward"
            disabled={!valid.length}
            onPress={() => navigation.navigate('Checkout', { fromCart: true })}
            style={{ minWidth: 168, marginVertical: 0 }}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', backgroundColor: COLORS.bg },
  skeletonWrap: { width: '100%', alignSelf: 'center', paddingTop: SPACING.lg },
  content: { paddingTop: SPACING.lg, paddingBottom: 28, gap: SPACING.md },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  pageTitle: { ...TYPO.display, fontSize: 24 },
  headerMeta: { ...TYPO.meta, fontWeight: '600' },
  group: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  groupName: {
    ...TYPO.sectionLabel,
    fontSize: 11,
    color: COLORS.textSecondary,
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    padding: SPACING.md,
    borderTopWidth: 1,
    borderColor: COLORS.surfaceMuted,
  },
  rowFirst: { borderTopWidth: 0 },
  thumbWrap: { width: 78, height: 78 },
  thumb: { width: 78, height: 78, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceMuted },
  noImg: { alignItems: 'center', justifyContent: 'center' },
  thumbOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(11,18,32,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  name: {
    ...TYPO.body,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
    flex: 1,
    letterSpacing: -0.1,
  },
  removeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceMuted,
  },
  unitPrice: {
    ...TYPO.body,
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.price,
    letterSpacing: -0.2,
    ...TYPO.numeric,
  },
  rowFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 'auto' },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qty: {
    minWidth: 20,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    ...TYPO.numeric,
  },
  warnDanger: { ...TYPO.meta, color: COLORS.danger, fontWeight: '600', marginTop: 3 },
  warnWarn: { ...TYPO.meta, color: COLORS.warning, fontWeight: '600', marginTop: 3 },
  splitNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  splitText: { ...TYPO.meta, flex: 1 },
  footerWrap: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    ...FLOATING_SHADOW,
  },
  footer: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  footerWide: { paddingHorizontal: 20 },
  footerLabel: { ...TYPO.meta, fontWeight: '600' },
  footerTotal: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.price,
    letterSpacing: -0.4,
    ...TYPO.numeric,
  },
});
