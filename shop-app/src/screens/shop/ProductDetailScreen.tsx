import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { formatPrice } from '../../utils/format';
import { confirmAction, notify } from '../../utils/dialog';
import { listenProduct, deleteProduct } from '../../service/productService';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import { Product } from '../../types';
import { CARD_SHADOW, COLORS, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function ProductDetailScreen({ route, navigation }: any) {
  const initial: Product = route.params.product;
  const { user, role } = useAuth();
  const { isTablet, gutter } = useResponsive();
  const [product, setProduct] = useState<Product>(initial);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [gone, setGone] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
  const activeImg = product.images?.[selectedIdx] ?? product.images?.[0];

  const openChat = () =>
    navigation.navigate('Chat', {
      screen: 'ChatRoom',
      params: { otherId: product.sellerId, otherName: product.sellerName },
    });

  const shareToSocial = () =>
    navigation.navigate('Social', { screen: 'CreatePost', params: { product }, initial: false });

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
        { paddingHorizontal: gutter, maxWidth: 980, width: '100%', alignSelf: 'center' },
      ]}
    >
      <View style={[styles.mainCard, isTablet && styles.mainCardWide]}>
        {/* Cột ảnh sản phẩm */}
        <View style={isTablet ? styles.mediaCol : undefined}>
          {activeImg ? (
            <Image source={{ uri: activeImg }} style={[styles.img, isTablet && styles.imgWide]} resizeMode="cover" />
          ) : (
            <View style={[styles.img, isTablet && styles.imgWide, styles.noImg]}>
              <Ionicons name="image-outline" size={48} color={COLORS.borderStrong} />
            </View>
          )}

          {product.images?.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbRow}
            >
              {product.images.map((uri, i) => {
                const active = i === selectedIdx;
                return (
                  <Pressable
                    key={i}
                    onPress={() => setSelectedIdx(i)}
                    style={[styles.thumbBtn, webCursor, active && styles.thumbActive]}
                  >
                    <Image source={{ uri }} style={styles.thumb} />
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Cột thông tin & hành động */}
        <View style={isTablet ? styles.infoCol : styles.infoColMobile}>
          <View style={styles.badgesRow}>
            <View style={styles.catBadge}>
              <Text style={styles.catText}>{product.category}</Text>
            </View>
            <View style={[styles.stockBadge, soldOut ? styles.stockOut : styles.stockIn]}>
              <Text style={[styles.stockText, soldOut ? styles.stockOutText : styles.stockInText]}>
                {soldOut ? 'Hết hàng' : `Còn ${product.stock} sản phẩm`}
              </Text>
            </View>
          </View>

          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>{formatPrice(product.price)}</Text>

          <View style={styles.sellerRow}>
            <Ionicons name="storefront-outline" size={16} color={COLORS.textMuted} />
            <Text style={styles.sellerText}>Người bán: <Text style={styles.sellerName}>{product.sellerName}</Text></Text>
          </View>

          {!!product.description && (
            <View style={styles.descBox}>
              <Text style={styles.descLabel}>Mô tả sản phẩm</Text>
              <Text style={styles.desc}>{product.description}</Text>
            </View>
          )}

          <View style={styles.ctaGroup}>
            {role === 'guest' && (
              <AppButton
                title="Đăng nhập để mua hàng"
                icon="log-in-outline"
                onPress={() => navigation.navigate('Account')}
              />
            )}

            {can.buy(role) && !isOwner && (
              <>
                <AppButton
                  title={soldOut ? 'Hết hàng' : 'Mua ngay (COD)'}
                  icon="bag-check-outline"
                  disabled={soldOut}
                  onPress={() => navigation.navigate('Checkout', { product })}
                />
                {soldOut && (
                  <Text style={styles.note}>Sản phẩm đang hết hàng, người bán cần cập nhật số lượng.</Text>
                )}
              </>
            )}

            {isOwner && (
              <View style={styles.ownerNote}>
                <Ionicons name="information-circle-outline" size={18} color={COLORS.warning} />
                <Text style={styles.note}>
                  Đây là sản phẩm của bạn. Hãy dùng tài khoản người mua khác để thử đặt hàng.
                </Text>
              </View>
            )}

            <View style={styles.secondaryRow}>
              {can.chat(role) && !isOwner && (
                <AppButton
                  title="Nhắn tin"
                  icon="chatbubble-outline"
                  variant="outline"
                  onPress={openChat}
                  style={{ flex: 1 }}
                />
              )}
              {can.chat(role) && (
                <AppButton
                  title="Chia sẻ"
                  icon="share-social-outline"
                  variant="outline"
                  onPress={shareToSocial}
                  style={{ flex: 1 }}
                />
              )}
            </View>

            {canEdit && (
              <View style={styles.adminBox}>
                <Text style={styles.adminTitle}>Quản lý sản phẩm</Text>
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
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
  },
  content: {
    paddingVertical: SPACING.lg,
    paddingBottom: 32,
  },
  mainCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  mainCardWide: {
    flexDirection: 'row',
    gap: SPACING.xxl,
    padding: SPACING.xl,
    alignItems: 'flex-start',
  },
  mediaCol: {
    flex: 1,
    maxWidth: 420,
  },
  infoCol: {
    flex: 1.1,
  },
  infoColMobile: {
    marginTop: SPACING.lg,
  },
  img: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
  },
  imgWide: {
    maxHeight: 400,
  },
  noImg: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbRow: {
    marginTop: 10,
    gap: 8,
  },
  thumbBtn: {
    borderRadius: RADIUS.sm,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  thumbActive: {
    borderColor: COLORS.primary,
  },
  thumb: {
    width: 64,
    height: 64,
    backgroundColor: COLORS.surfaceMuted,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  catBadge: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  catText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  stockBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  stockIn: { backgroundColor: COLORS.successLight },
  stockOut: { backgroundColor: COLORS.dangerLight },
  stockText: { fontSize: 12, fontWeight: '700' },
  stockInText: { color: COLORS.success },
  stockOutText: { color: COLORS.danger },
  name: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 29,
  },
  price: {
    fontSize: 24,
    color: COLORS.price,
    fontWeight: '800',
    marginTop: 8,
    fontVariant: ['tabular-nums'],
  },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  sellerText: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  sellerName: {
    color: COLORS.text,
    fontWeight: '600',
  },
  descBox: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  descLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  desc: {
    fontSize: 15,
    lineHeight: 23,
    color: COLORS.text,
  },
  ctaGroup: {
    marginTop: 18,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ownerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.warningLight,
    padding: 12,
    borderRadius: RADIUS.md,
    marginBottom: 8,
  },
  note: {
    flex: 1,
    color: COLORS.warning,
    fontSize: 13,
    lineHeight: 19,
  },
  adminBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  adminTitle: {
    fontWeight: '700',
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
});
