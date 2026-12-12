import React, { useEffect, useState } from 'react';
import {
  View,
  FlatList,
  Text,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listenPosts, toggleLike, deletePost } from '../../service/postService';
import { getProduct } from '../../service/productService';
import { confirmAction, notify } from '../../utils/dialog';
import PostCard from '../../components/PostCard';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import { Post, PostProduct } from '../../types';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function SocialFeedScreen({ navigation }: any) {
  const { user, role } = useAuth();
  const { gutter, isTablet } = useResponsive();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(
    () =>
      listenPosts(
        (list) => {
          setPosts(list);
          setLoading(false);
        },
        (e) => {
          console.warn('listenPosts', e.message);
          setLoading(false);
        }
      ),
    []
  );

  const onLike = async (p: Post) => {
    if (!user) return notify('Cần đăng nhập', 'Hãy đăng nhập để thích bài viết.');
    try {
      await toggleLike(p.id, user.uid, p.likedBy.includes(user.uid));
    } catch (e: any) {
      notify('Lỗi', e.message);
    }
  };

  const onDelete = (p: Post) =>
    confirmAction('Xóa bài viết', 'Bạn chắc chắn muốn xóa bài viết này?', 'Xóa', () =>
      deletePost(p.id).catch((e) => notify('Lỗi', e.message))
    );

  const openProduct = async (pp: PostProduct) => {
    try {
      const product = await getProduct(pp.id);
      if (!product || !product.isActive) {
        return notify('Không tìm thấy', 'Sản phẩm này đã bị xóa hoặc ngừng bán.');
      }
      navigation.navigate('Shop', {
        screen: 'ProductDetail',
        params: { product },
        initial: false,
      });
    } catch (e: any) {
      notify('Lỗi', e.message);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const Composer = user ? (
    <View style={styles.composer}>
      <View style={styles.composerTop}>
        <Avatar name={user.name} size={42} />
        <Pressable
          style={({ hovered, pressed }: any) => [
            styles.pill,
            webCursor,
            hovered && { backgroundColor: COLORS.border },
            pressed && { opacity: 0.85 },
          ]}
          onPress={() => navigation.navigate('CreatePost')}
        >
          <Text style={styles.pillText}>{user.name}, bạn muốn chia sẻ gì?</Text>
        </Pressable>
      </View>
      <View style={styles.quickRow}>
        <Pressable
          style={({ hovered, pressed }: any) => [
            styles.quick,
            webCursor,
            hovered && styles.quickHover,
            pressed && { opacity: 0.8 },
          ]}
          onPress={() => navigation.navigate('CreatePost')}
        >
          <Ionicons name="image-outline" size={20} color={COLORS.success} />
          <Text style={styles.quickText}>Thêm ảnh</Text>
        </Pressable>
        <View style={styles.divider} />
        <Pressable
          style={({ hovered, pressed }: any) => [
            styles.quick,
            webCursor,
            hovered && styles.quickHover,
            pressed && { opacity: 0.8 },
          ]}
          onPress={() => navigation.navigate('CreatePost')}
        >
          <Ionicons name="pricetag-outline" size={20} color={COLORS.primary} />
          <Text style={styles.quickText}>Gắn sản phẩm</Text>
        </Pressable>
      </View>
    </View>
  ) : (
    <Pressable
      style={({ hovered }: any) => [styles.composer, styles.guestBox, webCursor, hovered && { borderColor: COLORS.primaryBorder }]}
      onPress={() => navigation.navigate('Account')}
    >
      <Ionicons name="person-circle-outline" size={22} color={COLORS.primary} />
      <Text style={styles.guest}>Đăng nhập ở tab Cá nhân để đăng bài và tương tác với cộng đồng</Text>
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={[
          styles.listContent,
          {
            maxWidth: LAYOUT.maxFeed,
            width: '100%',
            alignSelf: 'center',
            paddingHorizontal: gutter,
          },
        ]}
        ListHeaderComponent={Composer}
        ListEmptyComponent={
          <EmptyState
            icon="chatbox-ellipses-outline"
            title="Chưa có bài viết nào"
            subtitle="Hãy là người đầu tiên chia sẻ trải nghiệm hoặc giới thiệu sản phẩm!"
          />
        }
        renderItem={({ item }) => {
          const isAuthor = !!user && item.authorId === user.uid;
          return (
            <PostCard
              post={item}
              uid={user?.uid}
              canEdit={isAuthor}
              canDelete={isAuthor || role === 'admin'}
              onLike={() => onLike(item)}
              onEdit={() => navigation.navigate('CreatePost', { post: item })}
              onDelete={() => onDelete(item)}
              onOpenProduct={openProduct}
            />
          );
        }}
      />

      {user && !isTablet && (
        <Pressable
          style={({ pressed }: any) => [styles.fab, webCursor, pressed && { opacity: 0.9 }]}
          onPress={() => navigation.navigate('CreatePost')}
          accessibilityRole="button"
          accessibilityLabel="Tạo bài viết mới"
        >
          <Ionicons name="add" size={28} color={COLORS.white} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
  },
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  listContent: {
    paddingTop: SPACING.md,
    paddingBottom: 92,
  },
  composer: {
    backgroundColor: COLORS.surface,
    marginBottom: SPACING.md,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  composerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pill: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    minHeight: 42,
    justifyContent: 'center',
  },
  pillText: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  quickRow: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: COLORS.surfaceMuted,
    gap: 6,
  },
  quick: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: RADIUS.md,
  },
  quickHover: {
    backgroundColor: COLORS.surfaceMuted,
  },
  quickText: {
    fontWeight: '600',
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  divider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginVertical: 4,
  },
  guestBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  guest: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#0F172A',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
