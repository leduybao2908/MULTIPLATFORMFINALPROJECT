import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  FlatList,
  Text,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import type { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listenPosts, fetchMorePosts, toggleLike, deletePost } from '../../service/postService';
import { getProduct } from '../../service/productService';
import { confirmAction, notify } from '../../utils/dialog';
import PostCard from '../../components/PostCard';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import { SkeletonList } from '../../components/Skeleton';
import { Post, PostProduct } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function SocialFeedScreen({ navigation }: any) {
  const { user, role } = useAuth();
  const { gutter } = useResponsive();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const cursor = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const newestId = useRef<string | null>(null);

  useEffect(
    () =>
      listenPosts(
        (list) => {
          setPosts(list);
          setLoading(false);

          // Chỉ đặt lại phân trang khi trang đầu đổi (có bài mới chèn lên đầu)
          const head = list[0]?.id ?? null;
          if (head !== newestId.current) {
            newestId.current = head;
            cursor.current = null;
            setHasMore(true);
          }
        },
        (e) => {
          console.warn('listenPosts', e.message);
          setLoading(false);
        }
      ),
    []
  );

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    try {
      setLoadingMore(true);
      const page = await fetchMorePosts(cursor.current);
      cursor.current = page.cursor;
      if (!page.posts.length) {
        setHasMore(false);
        return;
      }
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...page.posts.filter((p) => !seen.has(p.id))];
      });
    } catch (e: any) {
      console.warn('fetchMorePosts', e.message);
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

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

  const Header = (
    <View>
      <View style={styles.head}>
        <Text style={styles.eyebrow}>Cộng đồng</Text>
        <Text style={styles.title}>Bảng tin</Text>
      </View>

      {user ? (
        <Pressable
          style={({ hovered, pressed }: any) => [
            styles.composer,
            webCursor,
            hovered && { borderColor: COLORS.borderStrong },
            pressed && { transform: [{ scale: 0.996 }] },
          ]}
          onPress={() => navigation.navigate('CreatePost')}
        >
          <Avatar name={user.name} uri={user.avatar || undefined} size={36} />
          <Text style={styles.composerText} numberOfLines={1}>
            Chia sẻ điều gì đó, {user.name.split(' ').slice(-1)[0]}…
          </Text>
          <View style={styles.composerAction}>
            <Ionicons name="add" size={17} color={COLORS.white} />
          </View>
        </Pressable>
      ) : (
        <Pressable
          style={({ hovered }: any) => [styles.composer, webCursor, hovered && { borderColor: COLORS.borderStrong }]}
          onPress={() => navigation.getParent()?.navigate('Account', { screen: 'Login' })}
        >
          <Ionicons name="person-circle-outline" size={20} color={COLORS.textMuted} />
          <Text style={styles.composerText} numberOfLines={2}>
            Đăng nhập để đăng bài và tương tác
          </Text>
          <Ionicons name="chevron-forward" size={15} color={COLORS.borderStrong} />
        </Pressable>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.screen}>
        <View style={[styles.skeletonWrap, { paddingHorizontal: gutter }]}>
          <SkeletonList rows={3} />
        </View>
      </View>
    );
  }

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
        ListHeaderComponent={Header}
        ListEmptyComponent={
          <EmptyState
            icon="chatbox-ellipses-outline"
            title="Chưa có bài viết nào"
            subtitle="Chia sẻ trải nghiệm hoặc giới thiệu sản phẩm bạn đang bán."
            action={
              user ? (
                <Pressable
                  style={({ hovered }: any) => [styles.emptyCta, webCursor, hovered && { borderColor: COLORS.primary }]}
                  onPress={() => navigation.navigate('CreatePost')}
                >
                  <Text style={styles.emptyCtaText}>Viết bài đầu tiên</Text>
                </Pressable>
              ) : undefined
            }
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <ActivityIndicator color={COLORS.primary} size="small" />
            </View>
          ) : !hasMore && posts.length > 0 ? (
            <Text style={styles.endText}>Đã xem hết bài viết</Text>
          ) : undefined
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

      {user && (
        <Pressable
          style={({ pressed, hovered }: any) => [
            styles.fab,
            webCursor,
            hovered && { backgroundColor: COLORS.primaryHover },
            pressed && { transform: [{ scale: 0.94 }] },
          ]}
          onPress={() => navigation.navigate('CreatePost')}
          accessibilityRole="button"
          accessibilityLabel="Tạo bài viết mới"
        >
          <Ionicons name="create-outline" size={21} color={COLORS.white} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  skeletonWrap: {
    flex: 1,
    width: '100%',
    maxWidth: LAYOUT.maxFeed,
    alignSelf: 'center',
    paddingTop: SPACING.lg,
  },
  listContent: { paddingTop: SPACING.lg, paddingBottom: 100 },
  head: { marginBottom: SPACING.md, paddingHorizontal: 2 },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  title: { ...TYPO.display, fontSize: 24 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 7,
    marginBottom: SPACING.lg,
  },
  composerText: {
    flex: 1,
    ...TYPO.meta,
    fontSize: 13.5,
    color: COLORS.textMuted,
    paddingRight: 4,
  },
  composerAction: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCta: {
    paddingHorizontal: 16,
    minHeight: 40,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: { ...TYPO.body, fontSize: 13.5, fontWeight: '600' },
  footer: { paddingVertical: 22, alignItems: 'center' },
  endText: {
    ...TYPO.meta,
    fontSize: 11.5,
    textAlign: 'center',
    paddingVertical: 24,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
