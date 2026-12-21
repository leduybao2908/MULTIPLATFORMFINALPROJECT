import React from 'react';
import { View, Text, Image, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatPrice } from '../utils/format';
import { Product } from '../types';
import { CARD_SHADOW, COLORS, RADIUS, TYPO, webCursor } from '../theme';

type Props = {
  product: Product;
  width: number;
  onPress: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  style?: StyleProp<ViewStyle>;
};

export default function ProductCard({ product, width, onPress, onEdit, onDelete, style }: Props) {
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= 3;
  const hasActions = !!onEdit || !!onDelete;
  const rating = product.ratingCount && product.ratingAvg
    ? { avg: product.ratingAvg, count: product.ratingCount }
    : null;

  return (
    <Pressable
      style={({ hovered, pressed }: any) => [
        styles.card,
        webCursor,
        { width },
        hovered && styles.cardHover,
        pressed && { transform: [{ scale: 0.988 }] },
        style,
      ]}
      onPress={onPress}
    >
      <View style={styles.imgWrap}>
        {product.images?.[0] ? (
          <Image source={{ uri: product.images[0] }} style={styles.img} resizeMode="cover" />
        ) : (
          <View style={[styles.img, styles.noImg]}>
            <Ionicons name="image-outline" size={30} color={COLORS.borderStrong} />
          </View>
        )}

        <View style={styles.badgeStack}>
          {soldOut && (
            <View style={[styles.pill, styles.pillDanger]}>
              <Text style={styles.pillDangerText}>Hết hàng</Text>
            </View>
          )}
          {lowStock && (
            <View style={[styles.pill, styles.pillWarn]}>
              <Text style={styles.pillWarnText}>Còn {product.stock}</Text>
            </View>
          )}
        </View>

        {hasActions && (
          <View style={styles.actions}>
            {onEdit && (
              <Pressable
                style={({ hovered }: any) => [
                  styles.actionBtn,
                  webCursor,
                  hovered && { backgroundColor: COLORS.primaryLight },
                ]}
                hitSlop={8}
                accessibilityLabel="Sửa sản phẩm"
                onPress={(e) => {
                  e.stopPropagation?.();
                  onEdit();
                }}
              >
                <Ionicons name="create-outline" size={15} color={COLORS.primary} />
              </Pressable>
            )}
            {onDelete && (
              <Pressable
                style={({ hovered }: any) => [
                  styles.actionBtn,
                  webCursor,
                  hovered && { backgroundColor: COLORS.dangerLight },
                ]}
                hitSlop={8}
                accessibilityLabel="Xóa sản phẩm"
                onPress={(e) => {
                  e.stopPropagation?.();
                  onDelete();
                }}
              >
                <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
              </Pressable>
            )}
          </View>
        )}
      </View>

      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>

        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatPrice(product.price)}</Text>
          {rating && (
            <View style={styles.rating}>
              <Ionicons name="star" size={11} color="#B45309" />
              <Text style={styles.ratingText}>{rating.avg.toFixed(1)}</Text>
            </View>
          )}
        </View>

        <Text style={styles.seller} numberOfLines={1}>{product.sellerName}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  cardHover: {
    borderColor: COLORS.primaryBorder,
    shadowOpacity: 0.11,
    shadowRadius: 22,
  },
  imgWrap: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: COLORS.surfaceMuted,
  },
  img: {
    width: '100%',
    height: '100%',
  },
  noImg: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeStack: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    gap: 5,
    alignItems: 'flex-start',
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  pillDanger: { backgroundColor: 'rgba(200,30,58,0.94)' },
  pillDangerText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  pillWarn: { backgroundColor: 'rgba(253,243,226,0.96)' },
  pillWarnText: { color: COLORS.warning, fontSize: 11, fontWeight: '700' },
  actions: {
    position: 'absolute',
    top: 8,
    right: 8,
    gap: 6,
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  body: {
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 4,
  },
  name: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
    minHeight: 38,
    color: COLORS.text,
    letterSpacing: -0.1,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  price: {
    color: COLORS.price,
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.3,
    ...TYPO.numeric,
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.warning,
    ...TYPO.numeric,
  },
  seller: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 1,
  },
});
