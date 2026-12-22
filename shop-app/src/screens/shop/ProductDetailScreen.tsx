import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { formatPrice } from '../../utils/format';
import { confirmAction, notify } from '../../utils/dialog';
import { listenProduct, deleteProduct } from '../../service/productService';
import { addToCart } from '../../service/cartService';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import FadeImage from '../../components/FadeImage';
import PressableScale from '../../components/PressableScale';
import Pulse from '../../components/Pulse';
import ReviewSection from '../../components/ReviewSection';
import { Product } from '../../types';
import { CARD_SHADOW, COLORS, RADIUS, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function ProductDetailScreen({ route, navigation }: any) {
  const initial: Product = route.params.product;
  const { user, role } = useAuth();
  const { isTablet, gutter } = useResponsive();
  const [product, setProduct] = useState<Product>(initial);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [gone, setGone] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Số lượng người dùng chọn; 0 nghĩa là chưa chỉnh tay
  const [pickedQty, setPickedQty] = useState(0);
  const [adding, setAdding] = useState(false);

  // Luôn dùng dữ liệu mới nhất (số lượng, giá...)
  useEffect(
    () =>
      listenProduct(initial.id, (p) => {
        if (p) setProduct(p);
        else setGone(true);
      }),
    [initial.id]
  );

  if (gone) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon="alert-circle-outline"
          title="Sản phẩm này đã bị xóa"
          subtitle="Người bán hoặc quản trị viên đã gỡ sản phẩm khỏi cửa hàng."
          action={<AppButton title="Quay lại" onPress={() => navigation.goBack()} />}
        />
      </View>
    );
  }

  const isOwner = user?.uid === product.sellerId;
  const canEdit = !!user && (isOwner || role === 'admin');
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= 5;
  const activeImg = product.images?.[selectedIdx] ?? product.images?.[0];
  const maxQty = Math.max(product.stock, 1);
  const qty = Math.min(pickedQty || 1, maxQty);
  const changeQty = (d: number) =>
    setPickedQty((q) => Math.min(Math.max(1, (q || 1) + d), maxQty));

  const goLogin = () => navigation.getParent()?.navigate('Account', { screen: 'Login' });

  const onAddToCart = async () => {
    if (!user) return goLogin();
    try {
      setAdding(true);
      await addToCart(user.uid, product.id, qty, product.stock);
      notify('Đã thêm vào giỏ', `${qty} x ${product.name}`);
    } catch (e: any) {
      notify('Không thêm được', e.message);
    } finally {
      setAdding(false);
    }
  };

  const openChat = () =>
    navigation.navigate('Chat', {
      screen: 'ChatRoom',
      params: { otherId: product.sellerId, otherName: product.sellerName },
    });

  const shareToSocial = () =>
    navigation.navigate('Social', { screen: 'CreatePost', params: { product }, initial: false });

  const openSeller = () =>
    navigation.navigate('SellerProfile', {
      sellerId: product.sellerId,
      sellerName: product.sellerName,
    });

  const onDelete = () =>
    confirmAction('Xóa sản phẩm', `Xóa "${product.name}"? Không thể hoàn tác.`, 'Xóa', async () => {
      try {
        setDeleting(true);
        await deleteProduct(product.id);
        navigation.goBack();
      } catch (e: any) {
        setDeleting(false);
        notify('Không xóa được', e.message);
      }
    });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: gutter, maxWidth: 1040, width: '100%', alignSelf: 'center' },
      ]}
    >
      <View style={[styles.layout, isTablet && styles.layoutWide]}>
        {/* Cột ảnh sản phẩm */}
        <View style={[styles.mediaCol, isTablet && styles.mediaColWide]}>
          <View style={styles.imgFrame}>
            {activeImg ? (
              // key đổi theo ảnh để ảnh mới mờ dần vào, không nháy trắng
              <FadeImage key={activeImg} uri={activeImg} style={styles.img} />
            ) : (
              <View style={[styles.img, styles.noImg]}>
                <Ionicons name="image-outline" size={44} color={COLORS.borderStrong} />
              </View>
            )}
            {soldOut && (
              <View style={styles.imgBadge}>
                <Text style={styles.imgBadgeText}>Hết hàng</Text>
              </View>
            )}
          </View>

          {product.images?.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbRow}
            >
              {product.images.map((uri, i) => {
                const active = i === selectedIdx;
                return (
                  <PressableScale
                    key={i}
                    onPress={() => setSelectedIdx(i)}
                    scaleTo={0.93}
                    style={[styles.thumbBtn, webCursor, active && styles.thumbActive]}
                    accessibilityLabel={`Ảnh ${i + 1}`}
                  >
                    <FadeImage uri={uri} style={styles.thumb} />
                  </PressableScale>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Cột thông tin & hành động */}
        <View style={styles.infoCol}>
          <View style={styles.metaRow}>
            <Text style={styles.category}>{product.category}</Text>
            <View style={[styles.dot]} />
            <Text style={[styles.stock, soldOut && styles.stockOut, lowStock && styles.stockLow]}>
              {soldOut ? 'Hết hàng' : lowStock ? `Chỉ còn ${product.stock}` : `Còn ${product.stock}`}
            </Text>
          </View>

          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>{formatPrice(product.price)}</Text>

          <Pressable
            onPress={openSeller}
            style={({ hovered, pressed }: any) => [
              styles.storeCard,
              webCursor,
              hovered && styles.storeCardHover,
              pressed && { transform: [{ scale: 0.995 }] },
            ]}
            accessibilityLabel={`Xem gian hàng ${product.sellerName}`}
          >
            <View style={styles.storeIcon}>
              <Ionicons name="storefront-outline" size={16} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.storeLabel}>Người bán</Text>
              <Text style={styles.storeName} numberOfLines={1}>{product.sellerName}</Text>
            </View>
            <Text style={styles.storeCta}>Xem shop</Text>
            <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
          </Pressable>

          {!!product.description && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Mô tả</Text>
              <Text style={styles.desc}>{product.description}</Text>
            </View>
          )}

          {role === 'guest' && (
            <View style={styles.actionPanel}>
              <AppButton title="Đăng nhập để mua hàng" icon="log-in-outline" onPress={goLogin} />
            </View>
          )}

          {can.buy(role) && !isOwner && (
            <View style={styles.actionPanel}>
              <View style={styles.qtyRow}>
                <Text style={styles.qtyLabel}>Số lượng</Text>
                <View style={styles.stepper}>
                  <PressableScale
                    style={({ hovered }: any) => [
                      styles.stepBtn,
                      webCursor,
                      hovered && { backgroundColor: COLORS.surfaceMuted },
                    ]}
                    scaleTo={0.9}
                    onPress={() => changeQty(-1)}
                    accessibilityLabel="Giảm số lượng"
                  >
                    <Ionicons name="remove" size={15} color={COLORS.text} />
                  </PressableScale>
                  <Pulse trigger={qty} scale={1.16}>
                    <Text style={styles.qty}>{qty}</Text>
                  </Pulse>
                  <PressableScale
                    style={({ hovered }: any) => [
                      styles.stepBtn,
                      webCursor,
                      hovered && { backgroundColor: COLORS.surfaceMuted },
                    ]}
                    scaleTo={0.9}
                    onPress={() => changeQty(1)}
                    accessibilityLabel="Tăng số lượng"
                  >
                    <Ionicons name="add" size={15} color={COLORS.text} />
                  </PressableScale>
                </View>
              </View>

              <View style={styles.buyRow}>
                <AppButton
                  title="Thêm vào giỏ"
                  icon="cart-outline"
                  variant="outline"
                  disabled={soldOut}
                  loading={adding}
                  onPress={onAddToCart}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title={soldOut ? 'Hết hàng' : 'Mua ngay'}
                  icon="arrow-forward"
                  disabled={soldOut}
                  onPress={() => navigation.navigate('Checkout', { product })}
                  style={{ flex: 1 }}
                />
              </View>

              <Text style={styles.paymentNote}>Thanh toán khi nhận hàng (COD)</Text>
              {soldOut && (
                <Text style={styles.warnNote}>
                  Sản phẩm đang hết hàng, người bán cần cập nhật số lượng.
                </Text>
              )}
            </View>
          )}

          {isOwner && (
            <View style={styles.ownerNote}>
              <Ionicons name="information-circle-outline" size={17} color={COLORS.warning} />
              <Text style={styles.ownerText}>
                Đây là sản phẩm của bạn. Hãy dùng tài khoản người mua khác để thử đặt hàng.
              </Text>
            </View>
          )}

          <View style={styles.secondaryRow}>
            {can.chat(role) && !isOwner && (
              <AppButton
                title="Nhắn tin"
                icon="chatbubble-outline"
                variant="ghost"
                size="sm"
                onPress={openChat}
                style={{ flex: 1 }}
              />
            )}
            {can.chat(role) && (
              <AppButton
                title="Chia sẻ"
                icon="share-social-outline"
                variant="ghost"
                size="sm"
                onPress={shareToSocial}
                style={{ flex: 1 }}
              />
            )}
          </View>

          {canEdit && (
            <View style={styles.adminBox}>
              <Text style={styles.sectionLabel}>Quản lý sản phẩm</Text>
              <View style={styles.secondaryRow}>
                <AppButton
                  title="Sửa"
                  icon="create-outline"
                  size="sm"
                  onPress={() => navigation.navigate('AddProduct', { product })}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Xóa"
                  icon="trash-outline"
                  variant="danger"
                  size="sm"
                  onPress={onDelete}
                  loading={deleting}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          )}

          <ReviewSection productId={product.id} sellerId={product.sellerId} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', backgroundColor: COLORS.bg },
  content: { paddingVertical: SPACING.lg, paddingBottom: 40 },
  layout: { gap: SPACING.lg },
  layoutWide: { flexDirection: 'row', gap: SPACING.xxl, alignItems: 'flex-start' },
  mediaCol: { gap: 10 },
  mediaColWide: { flex: 1, maxWidth: 440, position: 'sticky' as any, top: 16 },
  imgFrame: {
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  img: { width: '100%', aspectRatio: 1, backgroundColor: COLORS.surfaceMuted },
  noImg: { alignItems: 'center', justifyContent: 'center' },
  imgBadge: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    backgroundColor: 'rgba(200,30,58,0.95)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  imgBadgeText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  thumbRow: { gap: 8, paddingRight: 4 },
  thumbBtn: {
    borderRadius: RADIUS.sm,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  thumbActive: { borderColor: COLORS.primary },
  thumb: { width: 62, height: 62, backgroundColor: COLORS.surfaceMuted },
  infoCol: { flex: 1.05, gap: 0 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  category: {
    ...TYPO.sectionLabel,
    fontSize: 11,
    color: COLORS.primary,
  },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: COLORS.borderStrong },
  stock: { ...TYPO.meta, fontWeight: '700', color: COLORS.success },
  stockLow: { color: COLORS.warning },
  stockOut: { color: COLORS.danger },
  name: {
    ...TYPO.display,
    fontSize: 25,
    lineHeight: 31,
    marginTop: 6,
  },
  price: {
    fontSize: 26,
    lineHeight: 32,
    color: COLORS.price,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 6,
    ...TYPO.numeric,
  },
  storeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    padding: 10,
    paddingRight: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  storeCardHover: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryLight,
  },
  storeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeLabel: { ...TYPO.sectionLabel, fontSize: 10 },
  storeName: { ...TYPO.body, fontSize: 13.5, fontWeight: '700', marginTop: 1 },
  storeCta: { ...TYPO.meta, fontSize: 12, fontWeight: '700', color: COLORS.primary },
  section: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  sectionLabel: { ...TYPO.sectionLabel, marginBottom: 8 },
  desc: { ...TYPO.body, color: COLORS.textSecondary },
  actionPanel: {
    marginTop: 18,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  qtyLabel: { ...TYPO.body, fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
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
    ...TYPO.numeric,
  },
  buyRow: { flexDirection: 'row', gap: 10 },
  paymentNote: { ...TYPO.meta, fontSize: 11.5, marginTop: 2 },
  warnNote: { ...TYPO.meta, color: COLORS.warning, fontWeight: '600', marginTop: 4 },
  secondaryRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  ownerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.warningLight,
    padding: 12,
    borderRadius: RADIUS.md,
    marginTop: 14,
  },
  ownerText: { ...TYPO.meta, color: COLORS.warning, fontWeight: '600', flex: 1, lineHeight: 18 },
  adminBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
