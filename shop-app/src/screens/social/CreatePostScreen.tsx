import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  Modal,
  FlatList,
  Pressable,
  Image,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { listenProducts } from '../../service/productService';
import { createPost, updatePost } from '../../service/postService';
import { pickImages } from '../../service/imageService';
import { formatPrice } from '../../utils/format';
import { notify } from '../../utils/dialog';
import Avatar from '../../components/Avatar';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import { Post, PostProduct, Product } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

const toPostProduct = (p: Product): PostProduct => ({
  id: p.id,
  name: p.name,
  price: p.price,
  image: p.images?.[0] ?? '',
});

export default function CreatePostScreen({ navigation, route }: any) {
  const editing: Post | undefined = route.params?.post;
  const { user } = useAuth();
  const { gutter, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();

  // Lấy sản phẩm chia sẻ ngay khi khởi tạo state để không cần setState trong effect
  const sharedProduct: Product | undefined = route.params?.product;

  const [text, setText] = useState(editing?.text ?? '');
  const [imageUrl, setImageUrl] = useState(editing?.imageUrl ?? '');
  const [product, setProduct] = useState<PostProduct | null>(
    editing?.product ?? (sharedProduct ? toPostProduct(sharedProduct) : null)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: editing ? 'Sửa bài viết' : 'Tạo bài viết' });
  }, [editing, navigation]);

  useEffect(() => listenProducts(setProducts), []);

  if (!user) return null;

  const choosePhoto = async () => {
    try {
      const [uri] = await pickImages(1);
      if (uri) setImageUrl(uri);
    } catch (e: any) {
      notify('Không chọn được ảnh', e.message);
    }
  };

  const canSubmit = !!text.trim() || !!product || !!imageUrl.trim();

  const onSubmit = async () => {
    if (!canSubmit) {
      return notify('Bài viết trống', 'Nhập nội dung, ảnh hoặc gắn sản phẩm.');
    }
    try {
      setLoading(true);
      if (editing) {
        await updatePost(editing.id, {
          text: text.trim(),
          imageUrl: imageUrl.trim(),
          product,
        });
      } else {
        await createPost({
          authorId: user.uid,
          authorName: user.name,
          authorRole: user.role,
          text: text.trim(),
          imageUrl: imageUrl.trim(),
          product,
          likedBy: [],
        });
      }
      navigation.navigate('SocialFeed');
    } catch (e: any) {
      notify('Không đăng được', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { maxWidth: LAYOUT.maxForm, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.head}>
        <Text style={styles.eyebrow}>{editing ? 'Chỉnh sửa' : 'Chia sẻ'}</Text>
        <Text style={styles.title}>{editing ? 'Sửa bài viết' : 'Bài viết mới'}</Text>
      </View>

      <View style={styles.box}>
        <View style={styles.who}>
          <Avatar name={user.name} uri={user.avatar || undefined} size={38} />
          <View style={{ flex: 1 }}>
            <Text style={styles.whoName} numberOfLines={1}>{user.name}</Text>
            <Text style={styles.whoSub}>Hiển thị công khai</Text>
          </View>
        </View>

        <AppInput
          placeholder="Bạn đang nghĩ gì? Chia sẻ trải nghiệm hoặc giới thiệu sản phẩm…"
          value={text}
          onChangeText={setText}
          multiline
          style={styles.textInput}
        />

        <Text style={styles.counter}>{text.trim().length} ký tự</Text>

        {!!imageUrl && (
          <View style={styles.imgWrap}>
            <Image source={{ uri: imageUrl }} style={styles.preview} resizeMode="cover" />
            <Pressable
              style={({ hovered }: any) => [styles.imgRemove, webCursor, hovered && { backgroundColor: COLORS.danger }]}
              onPress={() => setImageUrl('')}
              hitSlop={8}
              accessibilityLabel="Gỡ ảnh"
            >
              <Ionicons name="close" size={15} color={COLORS.white} />
            </Pressable>
          </View>
        )}

        {!!product && (
          <View style={styles.selected}>
            {product.image ? (
              <Image source={{ uri: product.image }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, styles.thumbEmpty]}>
                <Ionicons name="pricetag-outline" size={16} color={COLORS.borderStrong} />
              </View>
            )}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.pName} numberOfLines={2}>{product.name}</Text>
              <Text style={styles.pPrice}>{formatPrice(product.price)}</Text>
            </View>
            <Pressable
              onPress={() => setProduct(null)}
              hitSlop={10}
              style={webCursor}
              accessibilityLabel="Bỏ gắn sản phẩm"
            >
              <Ionicons name="close-circle" size={21} color={COLORS.textMuted} />
            </Pressable>
          </View>
        )}

        <View style={styles.attachRow}>
          {!imageUrl && (
            <Pressable
              onPress={choosePhoto}
              style={({ hovered, pressed }: any) => [
                styles.attachBtn,
                webCursor,
                hovered && styles.attachBtnHover,
                pressed && { transform: [{ scale: 0.98 }] },
              ]}
              accessibilityRole="button"
            >
              <Ionicons name="image-outline" size={16} color={COLORS.textSecondary} />
              <Text style={styles.attachText}>Ảnh</Text>
            </Pressable>
          )}
          {!product && (
            <Pressable
              onPress={() => setPickerOpen(true)}
              style={({ hovered, pressed }: any) => [
                styles.attachBtn,
                webCursor,
                hovered && styles.attachBtnHover,
                pressed && { transform: [{ scale: 0.98 }] },
              ]}
              accessibilityRole="button"
            >
              <Ionicons name="pricetag-outline" size={16} color={COLORS.textSecondary} />
              <Text style={styles.attachText}>Sản phẩm</Text>
            </Pressable>
          )}
        </View>
      </View>

      <AppButton
        title={editing ? 'Lưu thay đổi' : 'Đăng bài'}
        icon="arrow-forward"
        onPress={onSubmit}
        loading={loading}
        disabled={!canSubmit}
      />

      <Modal
        visible={pickerOpen}
        transparent={isTablet}
        animationType={isTablet ? 'fade' : 'slide'}
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={isTablet ? styles.modalBackdrop : [styles.modalFull, { paddingTop: insets.top }]}>
          <View style={isTablet ? styles.modalDialog : styles.modalFull}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Gắn sản phẩm</Text>
              <Pressable
                onPress={() => setPickerOpen(false)}
                hitSlop={10}
                style={({ hovered }: any) => [styles.closeBtn, webCursor, hovered && { backgroundColor: COLORS.surfaceMuted }]}
              >
                <Ionicons name="close" size={17} color={COLORS.textSecondary} />
              </Pressable>
            </View>
            <FlatList
              data={products}
              keyExtractor={(p) => p.id}
              ListEmptyComponent={
                <EmptyState
                  icon="pricetag-outline"
                  title="Chưa có sản phẩm nào"
                  subtitle="Đăng sản phẩm trước để có thể gắn vào bài viết."
                />
              }
              renderItem={({ item }) => (
                <Pressable
                  style={({ hovered, pressed }: any) => [
                    styles.pickerRow,
                    webCursor,
                    hovered && { backgroundColor: COLORS.surfaceMuted },
                    pressed && { opacity: 0.9 },
                  ]}
                  onPress={() => {
                    setProduct(toPostProduct(item));
                    setPickerOpen(false);
                  }}
                >
                  {item.images?.[0] ? (
                    <Image source={{ uri: item.images[0] }} style={styles.thumb} />
                  ) : (
                    <View style={[styles.thumb, styles.thumbEmpty]}>
                      <Ionicons name="image-outline" size={16} color={COLORS.borderStrong} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.pName} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.pPrice}>{formatPrice(item.price)}</Text>
                    <Text style={styles.seller} numberOfLines={1}>{item.sellerName}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={14} color={COLORS.borderStrong} />
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingTop: SPACING.lg, paddingBottom: 40, gap: SPACING.md },
  head: { paddingHorizontal: 2 },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  title: { ...TYPO.display, fontSize: 24 },
  box: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  whoName: { ...TYPO.body, fontSize: 14, fontWeight: '700', letterSpacing: -0.1 },
  whoSub: { ...TYPO.meta, fontSize: 11.5 },
  textInput: {
    minHeight: 132,
    textAlignVertical: 'top',
    borderWidth: 0,
    borderColor: 'transparent',
    backgroundColor: COLORS.surfaceMuted,
    paddingTop: 12,
  },
  counter: { ...TYPO.meta, fontSize: 11, textAlign: 'right', marginTop: 4 },
  imgWrap: { marginTop: 10 },
  preview: {
    width: '100%',
    height: 240,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
  },
  imgRemove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(16,20,27,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    marginTop: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  attachRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  attachBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  attachBtnHover: { borderColor: COLORS.borderStrong, backgroundColor: COLORS.surfaceMuted },
  attachText: { ...TYPO.body, fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  thumb: { width: 46, height: 46, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  pName: { ...TYPO.body, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  pPrice: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 13.5,
    letterSpacing: -0.2,
    ...TYPO.numeric,
  },
  seller: { ...TYPO.meta, fontSize: 11 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalDialog: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '80%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  modalFull: { flex: 1, backgroundColor: COLORS.surface },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  modalTitle: { ...TYPO.title, fontSize: 16 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
});
