import React, { useState } from 'react';
import { View, Text, Image, Pressable, Modal, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from './Avatar';
import { Post, PostProduct } from '../types';
import { formatPrice, formatTimeAgo } from '../utils/format';
import PostImage from './PostImage';
import { CARD_SHADOW, COLORS, RADIUS, SPACING, webCursor } from '../theme';
import { useResponsive } from '../utils/responsive';

type Props = {
  post: Post;
  uid?: string;
  canEdit: boolean;
  canDelete: boolean;
  onLike: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenProduct: (p: PostProduct) => void;
};

const ROLE_BADGE: Record<string, string> = { seller: 'Người bán', admin: 'Admin' };

export default function PostCard({
  post, uid, canEdit, canDelete, onLike, onEdit, onDelete, onOpenProduct,
}: Props) {
  const { isTablet } = useResponsive();
  const [expanded, setExpanded] = useState(false);
  const [viewer, setViewer] = useState(false);
  const [menu, setMenu] = useState(false);

  const liked = !!uid && post.likedBy.includes(uid);
  const badge = ROLE_BADGE[post.authorRole];
  const longText = post.text.length > 160 || post.text.split('\n').length > 4;
  const hasMenu = canEdit || canDelete;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Avatar name={post.authorName} size={42} />
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{post.authorName}</Text>
            {badge && (
              <View style={styles.badge}>
                <Ionicons name="storefront" size={10} color={COLORS.primaryHover} />
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
            )}
          </View>
          <Text style={styles.time}>
            {formatTimeAgo(post.createdAt)}
            {post.editedAt ? ' · đã chỉnh sửa' : ''}
          </Text>
        </View>
        {hasMenu && (
          <Pressable
            onPress={() => setMenu(true)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Tùy chọn bài viết"
            style={({ hovered, pressed }: any) => [
              styles.menuBtn,
              webCursor,
              hovered && { backgroundColor: COLORS.border },
              pressed && { opacity: 0.75 },
            ]}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={COLORS.textSecondary} />
          </Pressable>
        )}
      </View>

      {!!post.text && (
        <>
          <Text style={styles.text} numberOfLines={expanded ? undefined : 4}>{post.text}</Text>
          {longText && (
            <Pressable onPress={() => setExpanded(!expanded)} style={webCursor}>
              <Text style={styles.more}>{expanded ? 'Thu gọn' : 'Xem thêm'}</Text>
            </Pressable>
          )}
        </>
      )}

      {!!post.imageUrl && <PostImage uri={post.imageUrl} onPress={() => setViewer(true)} />}

      {post.product && (
        <Pressable
          style={({ hovered, pressed }: any) => [
            styles.productLink,
            webCursor,
            hovered && styles.productLinkHover,
            pressed && { opacity: 0.9 },
          ]}
          onPress={() => onOpenProduct(post.product!)}
        >
          {post.product.image ? (
            <Image source={{ uri: post.product.image }} style={styles.productImg} />
          ) : (
            <View style={[styles.productImg, styles.noImg]}>
              <Ionicons name="pricetag-outline" size={20} color={COLORS.textMuted} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.productName} numberOfLines={2}>{post.product.name}</Text>
            <Text style={styles.productPrice}>{formatPrice(post.product.price)}</Text>
          </View>
          <View style={styles.viewBtn}>
            <Text style={styles.viewBtnText}>Xem</Text>
          </View>
        </Pressable>
      )}

      <View style={styles.footer}>
        <Pressable
          style={({ hovered, pressed }: any) => [
            styles.likeBtn,
            webCursor,
            liked && styles.likeOn,
            !liked && hovered && { backgroundColor: COLORS.border },
            pressed && { opacity: 0.8 },
          ]}
          onPress={onLike}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={liked ? 'Bỏ thích' : 'Thích bài viết'}
        >
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={18}
            color={liked ? '#e11d48' : COLORS.textSecondary}
          />
          <Text style={[styles.likeText, liked && { color: '#e11d48' }]}>
            {post.likedBy.length > 0 ? `${post.likedBy.length} Thích` : 'Thích'}
          </Text>
        </Pressable>
      </View>

      {/* Xem toàn màn hình */}
      <Modal visible={viewer} animationType="fade" onRequestClose={() => setViewer(false)}>
        <View style={styles.viewer}>
          <Image source={{ uri: post.imageUrl }} style={styles.full} resizeMode="contain" />
          <Pressable
            style={[styles.close, webCursor]}
            onPress={() => setViewer(false)}
            hitSlop={12}
            accessibilityLabel="Đóng ảnh"
          >
            <Ionicons name="close" size={28} color={COLORS.white} />
          </Pressable>
        </View>
      </Modal>

      {/* Menu Sửa / Xóa */}
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable
          style={[styles.overlay, isTablet && styles.overlayCenter]}
          onPress={() => setMenu(false)}
        >
          <Pressable style={[styles.sheet, isTablet && styles.dialog]} onPress={(e) => e.stopPropagation()}>
            {canEdit && (
              <Pressable
                style={({ hovered }: any) => [styles.sheetItem, webCursor, hovered && styles.sheetItemHover]}
                onPress={() => { setMenu(false); onEdit(); }}
              >
                <Ionicons name="create-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sheetText}>Sửa bài viết</Text>
              </Pressable>
            )}
            {canDelete && (
              <Pressable
                style={({ hovered }: any) => [styles.sheetItem, webCursor, hovered && styles.sheetItemHover]}
                onPress={() => { setMenu(false); onDelete(); }}
              >
                <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
                <Text style={[styles.sheetText, { color: COLORS.danger }]}>Xóa bài viết</Text>
              </Pressable>
            )}
            <Pressable
              style={({ hovered }: any) => [
                styles.sheetItem,
                styles.sheetCancel,
                webCursor,
                hovered && styles.sheetItemHover,
              ]}
              onPress={() => setMenu(false)}
            >
              <Text style={[styles.sheetText, { color: COLORS.textSecondary }]}>Đóng</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontWeight: '700',
    fontSize: 15,
    color: COLORS.text,
    flexShrink: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    color: COLORS.primaryHover,
    fontSize: 11,
    fontWeight: '600',
  },
  time: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 15,
    lineHeight: 23,
    color: COLORS.text,
  },
  more: {
    color: COLORS.primary,
    fontWeight: '600',
    marginTop: 4,
    fontSize: 14,
  },
  productLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    marginTop: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  productLinkHover: {
    borderColor: COLORS.primary,
  },
  productImg: {
    width: 54,
    height: 54,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
  },
  noImg: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  productName: {
    fontWeight: '600',
    fontSize: 14,
    color: COLORS.text,
  },
  productPrice: {
    color: COLORS.price,
    fontWeight: '700',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  viewBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  viewBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: COLORS.surfaceMuted,
  },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
  },
  likeOn: {
    backgroundColor: '#ffe4e6',
  },
  likeText: {
    color: COLORS.textSecondary,
    fontWeight: '600',
    fontSize: 13,
  },
  viewer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
  },
  full: {
    width: '100%',
    height: '100%',
  },
  close: {
    position: 'absolute',
    top: 44,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  overlayCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: 12,
    paddingBottom: 28,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: RADIUS.lg,
    paddingBottom: 12,
    ...CARD_SHADOW,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.md,
  },
  sheetItemHover: {
    backgroundColor: COLORS.surfaceMuted,
  },
  sheetCancel: {
    justifyContent: 'center',
    marginTop: 4,
    borderTopWidth: 1,
    borderColor: COLORS.surfaceMuted,
  },
  sheetText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
});
