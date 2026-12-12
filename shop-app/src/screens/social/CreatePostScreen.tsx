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
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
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

  const [text, setText] = useState(editing?.text ?? '');
  const [imageUrl, setImageUrl] = useState(editing?.imageUrl ?? '');
  const [product, setProduct] = useState<PostProduct | null>(
    editing?.product ?? (route.params?.product ? toPostProduct(route.params.product) : null)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: editing ? 'Sửa bài viết' : 'Tạo bài viết' });
  }, [editing]);

  // Khi mở từ nút "Chia sẻ" ở trang sản phẩm
  useEffect(() => {
    if (!editing && route.params?.product) setProduct(toPostProduct(route.params.product));
  }, [route.params?.product]);

  useEffect(() => listenProducts(setProducts), []);

  if (!user) return null;

  const choosePhoto = async () => {
    try {
      const [uri] = await pickImages(1);
      if (uri) setImageUrl(uri);
    } catch (e: any) {
      notify('Lỗi', e.message);
    }
  };

  const onSubmit = async () => {
    if (!text.trim() && !product && !imageUrl.trim()) {
      return notify('Bài viết trống', 'Hãy nhập nội dung, ảnh hoặc gắn sản phẩm.');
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
      notify('Lỗi', e.message);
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
      <View style={styles.box}>
        <View style={styles.who}>
          <Avatar name={user.name} size={42} />
          <View>
            <Text style={styles.whoName}>{user.name}</Text>
            <Text style={styles.whoSub}>Bài viết công khai</Text>
          </View>
        </View>

        <AppInput
          placeholder="Bạn đang nghĩ gì? Chia sẻ cảm nhận hoặc giới thiệu sản phẩm..."
          value={text}
          onChangeText={setText}
          multiline
          style={styles.textInput}
        />

        {imageUrl ? (
          <View style={styles.imgWrap}>
            <Image source={{ uri: imageUrl }} style={styles.preview} resizeMode="cover" />
            <Pressable
              style={[styles.imgRemove, webCursor]}
              onPress={() => setImageUrl('')}
              hitSlop={8}
              accessibilityLabel="Gỡ ảnh"
            >
              <Ionicons name="close" size={18} color={COLORS.white} />
            </Pressable>
          </View>
        ) : null}

        {product ? (
          <View style={styles.selected}>
            {product.image ? (
              <Image source={{ uri: product.image }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, { backgroundColor: COLORS.surfaceMuted }]} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.pName} numberOfLines={2}>{product.name}</Text>
              <Text style={styles.pPrice}>{formatPrice(product.price)}</Text>
            </View>
            <Pressable
              onPress={() => setProduct(null)}
              hitSlop={10}
              style={webCursor}
              accessibilityLabel="Bỏ gắn sản phẩm"
            >
              <Ionicons name="close-circle" size={24} color={COLORS.textMuted} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.attachRow}>
          {!imageUrl && (
            <AppButton
              title="Thêm ảnh"
              icon="image-outline"
              variant="outline"
              size="sm"
              onPress={choosePhoto}
              style={{ flex: 1 }}
            />
          )}
          {!product && (
            <AppButton
              title="Gắn sản phẩm"
              icon="pricetag-outline"
              variant="outline"
              size="sm"
              onPress={() => setPickerOpen(true)}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </View>

      <AppButton
        title={editing ? 'Lưu thay đổi' : 'Đăng bài'}
        icon="send-outline"
        onPress={onSubmit}
        loading={loading}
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
              <Text style={styles.modalTitle}>Chọn sản phẩm gắn kèm</Text>
              <Pressable onPress={() => setPickerOpen(false)} hitSlop={10} style={webCursor}>
                <Text style={styles.link}>Đóng</Text>
              </Pressable>
            </View>
            <FlatList
              data={products}
              keyExtractor={(p) => p.id}
              ListEmptyComponent={
                <EmptyState icon="pricetag-outline" title="Chưa có sản phẩm nào" />
              }
              renderItem={({ item }) => (
                <Pressable
                  style={({ hovered, pressed }: any) => [
                    styles.item,
                    webCursor,
                    hovered && { backgroundColor: COLORS.surfaceMuted },
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={() => {
                    setProduct(toPostProduct(item));
                    setPickerOpen(false);
                  }}
                >
                  {item.images?.[0] ? (
                    <Image source={{ uri: item.images[0] }} style={styles.thumb} />
                  ) : (
                    <View style={[styles.thumb, { backgroundColor: COLORS.surfaceMuted }]} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pName} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.pPrice}>{formatPrice(item.price)}</Text>
                    <Text style={styles.seller}>Bán bởi {item.sellerName}</Text>
                  </View>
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
  content: { paddingVertical: SPACING.lg, paddingBottom: 32 },
  box: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  whoName: { fontWeight: '700', fontSize: 16, color: COLORS.text },
  whoSub: { fontSize: 12, color: COLORS.textMuted },
  textInput: {
    minHeight: 120,
    textAlignVertical: 'top',
    borderWidth: 0,
    backgroundColor: COLORS.surfaceMuted,
  },
  imgWrap: { marginVertical: 8 },
  preview: { width: '100%', height: 240, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceMuted },
  imgRemove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15,23,42,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    marginVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryLight,
  },
  attachRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  thumb: { width: 54, height: 54, borderRadius: RADIUS.sm },
  pName: { fontWeight: '600', fontSize: 14, color: COLORS.text },
  pPrice: { color: COLORS.price, fontWeight: '700', marginTop: 2, fontVariant: ['tabular-nums'] },
  seller: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  link: { color: COLORS.primary, fontWeight: '700', fontSize: 15 },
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
    ...CARD_SHADOW,
  },
  modalFull: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  item: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: COLORS.surfaceMuted,
  },
});
