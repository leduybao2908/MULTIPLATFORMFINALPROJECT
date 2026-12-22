import React, { useEffect, useState } from 'react';
import { Animated, Easing, View, Text, Image, Pressable, Modal, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from './Avatar';
import { Post, PostProduct } from '../types';
import { formatPrice, formatTimeAgo } from '../utils/format';
import PostImage from './PostImage';
import { COLORS, RADIUS, SPACING, TYPO, webCursor } from '../theme';
import { useReducedMotion } from '../utils/motion';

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

const ROLE_BADGE: Record<string, string> = { seller: 'Người bán', admin: 'Quản trị' };

export default function PostCard({
  post, uid, canEdit, canDelete, onLike, onEdit, onDelete, onOpenProduct,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [viewer, setViewer] = useState(false);
  const [menu, setMenu] = useState(false);
  const reduced = useReducedMotion();
  const [heart] = useState(() => new Animated.Value(1));

  const liked = !!uid && post.likedBy.includes(uid);

  // Nhịp "pop" khi trạng thái thích đổi, chỉ khi người dùng vừa bấm.
  useEffect(() => {
    if (reduced) return;
    Animated.sequence([
      Animated.timing(heart, {
        toValue: 1.24,
        duration: 110,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(heart, {
        toValue: 1,
        speed: 20,
        bounciness: 0,
        useNativeDriver: true,
      }),
    ]).start();
  }, [liked, heart, reduced]);
  const badge = ROLE_BADGE[post.authorRole];
  const longText = post.text.length > 160 || post.text.split('\n').length > 4;
  const hasMenu = canEdit || canDelete;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Avatar name={post.authorName} size={36} />
        <View style={styles.headerBody}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{post.authorName}</Text>
            {badge && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
            )}
          </View>
          <Text style={styles.time}>
            {formatTimeAgo(post.createdAt)}
            {post.editedAt ? ' · đã sửa' : ''}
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
              hovered && { backgroundColor: COLORS.surfaceMuted },
              pressed && { opacity: 0.75 },
            ]}
          >
            <Ionicons name="ellipsis-horizontal" size={16} color={COLORS.textMuted} />
          </Pressable>
        )}
      </View>

      {!!post.text && (
        <>
          <Text style={styles.text} numberOfLines={expanded ? undefined : 5}>{post.text}</Text>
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
            pressed && { transform: [{ scale: 0.995 }] },
          ]}
          onPress={() => onOpenProduct(post.product!)}
        >
          {post.product.image ? (
            <Image source={{ uri: post.product.image }} style={styles.productImg} />
          ) : (
            <View style={[styles.productImg, styles.noImg]}>
              <Ionicons name="pricetag-outline" size={17} color={COLORS.borderStrong} />
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.productName} numberOfLines={2}>{post.product.name}</Text>
            <Text style={styles.productPrice}>{formatPrice(post.product.price)}</Text>
          </View>
          <View style={styles.viewBtn}>
            <Text style={styles.viewBtnText}>Xem</Text>
            <Ionicons name="arrow-forward" size={12} color={COLORS.white} />
          </View>
        </Pressable>
      )}

      <View style={styles.footer}>
        <Pressable
          style={({ hovered, pressed }: any) => [
            styles.likeBtn,
            webCursor,
            liked && styles.likeOn,
            !liked && hovered && { backgroundColor: COLORS.surfaceMuted },
            pressed && { transform: [{ scale: 0.95 }] },
          ]}
          onPress={onLike}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={liked ? 'Bỏ thích' : 'Thích bài viết'}
        >
          <Animated.View style={{ transform: [{ scale: heart }] }}>
            <Ionicons
              name={liked ? 'heart' : 'heart-outline'}
              size={16}
              color={liked ? COLORS.danger : COLORS.textMuted}
            />
          </Animated.View>
          <Text style={[styles.likeText, liked && styles.likeTextOn]}>
            {post.likedBy.length > 0 ? post.likedBy.length : 'Thích'}
          </Text>
        </Pressable>
      </View>

      {/* Xem ảnh toàn màn hình */}
      <Modal visible={viewer} animationType="fade" onRequestClose={() => setViewer(false)}>
        <View style={styles.viewer}>
          <Image source={{ uri: post.imageUrl }} style={styles.full} resizeMode="contain" />
          <Pressable
            style={[styles.close, webCursor]}
            onPress={() => setViewer(false)}
            hitSlop={12}
            accessibilityLabel="Đóng ảnh"
          >
            <Ionicons name="close" size={26} color={COLORS.white} />
          </Pressable>
        </View>
      </Modal>

      {/* Menu sửa / xóa */}
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={styles.overlay} onPress={() => setMenu(false)}>
          <Pressable style={styles.dialog} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.dialogLabel}>Bài viết</Text>
            {canEdit && (
              <Pressable
                style={({ hovered }: any) => [styles.sheetItem, webCursor, hovered && styles.sheetItemHover]}
                onPress={() => { setMenu(false); onEdit(); }}
              >
                <Ionicons name="create-outline" size={18} color={COLORS.textSecondary} />
                <Text style={styles.sheetText}>Sửa bài viết</Text>
              </Pressable>
            )}
            {canDelete && (
              <Pressable
                style={({ hovered }: any) => [styles.sheetItem, webCursor, hovered && styles.sheetItemHover]}
                onPress={() => { setMenu(false); onDelete(); }}
              >
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                <Text style={[styles.sheetText, { color: COLORS.danger }]}>Xóa bài viết</Text>
              </Pressable>
            )}
            <Pressable
              style={({ hovered }: any) => [styles.sheetItem, webCursor, hovered && styles.sheetItemHover]}
              onPress={() => setMenu(false)}
            >
              <Ionicons name="close" size={18} color={COLORS.textMuted} />
              <Text style={[styles.sheetText, { color: COLORS.textMuted }]}>Đóng</Text>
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
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  headerBody: { flex: 1, gap: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: {
    ...TYPO.body,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.15,
    flexShrink: 1,
  },
  badge: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  badgeText: { ...TYPO.sectionLabel, fontSize: 8.5, color: COLORS.textSecondary },
  time: { ...TYPO.meta, fontSize: 11 },
  menuBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...TYPO.body,
    fontSize: 14.5,
    lineHeight: 21,
    color: COLORS.textSecondary,
  },
  more: { ...TYPO.body, fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  productLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    marginTop: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  productLinkHover: { borderColor: COLORS.borderStrong },
  productImg: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
  },
  noImg: { alignItems: 'center', justifyContent: 'center' },
  productName: { ...TYPO.body, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  productPrice: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 13.5,
    letterSpacing: -0.2,
    ...TYPO.numeric,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.text,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  viewBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 11.5 },
  footer: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    minHeight: 30,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  likeOn: { backgroundColor: COLORS.dangerLight, borderColor: COLORS.dangerLight },
  likeText: { fontWeight: '700', fontSize: 12, color: COLORS.textMuted, ...TYPO.numeric },
  likeTextOn: { color: COLORS.danger },
  viewer: { flex: 1, backgroundColor: '#0B0F14', justifyContent: 'center' },
  full: { width: '100%', height: '100%' },
  close: {
    position: 'absolute',
    top: 44,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 10,
  },
  dialogLabel: {
    ...TYPO.sectionLabel,
    fontSize: 9.5,
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 8,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: RADIUS.sm,
  },
  sheetItemHover: { backgroundColor: COLORS.surfaceMuted },
  sheetText: { ...TYPO.body, fontSize: 14, fontWeight: '600' },
});
