import React, { useLayoutEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { addProduct, updateProduct } from '../../service/productService';
import { pickImages } from '../../service/imageService';
import { notify } from '../../utils/dialog';
import { formatPrice } from '../../utils/format';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { Product } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

const MAX_IMAGES = 3;
const MAX_IMAGE_CHARS = 850_000;

export default function AddProductScreen({ navigation, route }: any) {
  const editing: Product | undefined = route.params?.product;
  const { user, role } = useAuth();
  const { gutter } = useResponsive();

  const [name, setName] = useState(editing?.name ?? '');
  const [price, setPrice] = useState(editing ? String(editing.price) : '');
  const [stock, setStock] = useState(editing ? String(editing.stock) : '');
  const [category, setCategory] = useState(editing?.category ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [imageUrl, setImageUrl] = useState('');
  const [images, setImages] = useState<string[]>(editing?.images ?? []);
  const [picking, setPicking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [k: string]: string }>({});

  useLayoutEffect(() => {
    navigation.setOptions({ title: editing ? 'Sửa sản phẩm' : 'Thêm sản phẩm' });
  }, [editing, navigation]);

  const preview = useMemo(() => {
    const p = Number(price);
    return p > 0 ? formatPrice(p) : '';
  }, [price]);

  if (!user || !can.manageProduct(role)) return null;

  const addFromLibrary = async () => {
    const left = MAX_IMAGES - images.length;
    if (left <= 0) return notify('Đã đủ ảnh', `Tối đa ${MAX_IMAGES} ảnh cho mỗi sản phẩm`);
    try {
      setPicking(true);
      const picked = await pickImages(left);
      setImages((prev) => [...prev, ...picked]);
    } catch (e: any) {
      notify('Không chọn được ảnh', e.message);
    } finally {
      setPicking(false);
    }
  };

  const validate = () => {
    const next: { [k: string]: string } = {};
    const p = Number(price);
    const s = Number(stock);

    if (!name.trim()) next.name = 'Nhập tên sản phẩm';
    if (!price.trim()) next.price = 'Nhập giá bán';
    else if (!Number.isFinite(p) || p <= 0) next.price = 'Giá phải lớn hơn 0';
    if (stock.trim() === '' || !Number.isFinite(s) || s < 0) next.stock = 'Số lượng không hợp lệ';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async () => {
    if (!validate()) return;

    const all = imageUrl.trim() ? [...images, imageUrl.trim()] : images;
    if (all.join('').length > MAX_IMAGE_CHARS) {
      return notify('Ảnh quá nặng', 'Bỏ bớt ảnh hoặc chọn ảnh nhỏ hơn.');
    }

    try {
      setLoading(true);
      const common = {
        name: name.trim(),
        description: description.trim(),
        price: Number(price),
        stock: Math.floor(Number(stock)),
        category: category.trim() || 'Khác',
        images: all,
      };
      if (editing) {
        await updateProduct(editing.id, common);
      } else {
        await addProduct({
          ...common,
          sellerId: user.uid,
          sellerName: user.name,
          isActive: true,
        });
      }
      navigation.goBack();
    } catch (e: any) {
      notify('Không lưu được', e.message);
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
        <Text style={styles.eyebrow}>{editing ? 'Cập nhật' : 'Đăng bán'}</Text>
        <Text style={styles.title}>{editing ? 'Sửa sản phẩm' : 'Sản phẩm mới'}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Thông tin cơ bản</Text>
        <AppInput
          label="Tên sản phẩm"
          placeholder="Áo thun cotton form rộng"
          value={name}
          onChangeText={setName}
          error={errors.name}
        />
        <View style={styles.row2}>
          <AppInput
            label="Giá bán"
            placeholder="150000"
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
            error={errors.price}
            hint={preview || 'Đơn vị: VNĐ'}
            containerStyle={{ flex: 1 }}
          />
          <AppInput
            label="Tồn kho"
            placeholder="10"
            value={stock}
            onChangeText={setStock}
            keyboardType="numeric"
            error={errors.stock}
            containerStyle={{ flex: 1 }}
          />
        </View>
        <AppInput
          label="Danh mục"
          placeholder="Thời trang, Điện tử, Gia dụng…"
          value={category}
          onChangeText={setCategory}
          hint="Để trống sẽ xếp vào danh mục Khác"
        />
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Hình ảnh</Text>
          <Text style={styles.counter}>
            {images.length}
            <Text style={styles.counterMuted}>/{MAX_IMAGES}</Text>
          </Text>
        </View>

        <View style={styles.grid}>
          {images.map((uri, i) => (
            <View key={i} style={styles.tile}>
              <Image source={{ uri }} style={styles.tileImg} />
              <Pressable
                style={({ hovered }: any) => [
                  styles.tileRemove,
                  webCursor,
                  hovered && { backgroundColor: COLORS.danger },
                ]}
                hitSlop={8}
                accessibilityLabel="Xóa ảnh"
                onPress={() => setImages(images.filter((_, j) => j !== i))}
              >
                <Ionicons name="close" size={12} color={COLORS.white} />
              </Pressable>
              {i === 0 && (
                <View style={styles.coverTag}>
                  <Text style={styles.coverText}>Ảnh bìa</Text>
                </View>
              )}
            </View>
          ))}

          {images.length < MAX_IMAGES && (
            <Pressable
              onPress={addFromLibrary}
              disabled={picking}
              style={({ hovered, pressed }: any) => [
                styles.addTile,
                webCursor,
                hovered && { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
                pressed && { transform: [{ scale: 0.98 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Thêm ảnh"
            >
              <Ionicons
                name={picking ? 'hourglass-outline' : 'add'}
                size={22}
                color={COLORS.primary}
              />
              <Text style={styles.addTileText}>{picking ? 'Đang chọn' : 'Thêm ảnh'}</Text>
            </Pressable>
          )}
        </View>

        <AppInput
          label="Hoặc dán liên kết ảnh"
          placeholder="https://…"
          value={imageUrl}
          onChangeText={setImageUrl}
          autoCapitalize="none"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Mô tả</Text>
        <AppInput
          placeholder="Chất liệu, kích thước, bảo hành, lưu ý khi dùng…"
          value={description}
          onChangeText={setDescription}
          multiline
          style={{ minHeight: 110, textAlignVertical: 'top' }}
        />
      </View>

      <AppButton
        title={editing ? 'Lưu thay đổi' : 'Đăng sản phẩm'}
        icon="checkmark"
        onPress={onSubmit}
        loading={loading}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingTop: SPACING.lg, paddingBottom: 40, gap: SPACING.md },
  head: { paddingHorizontal: 2 },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  title: { ...TYPO.display, fontSize: 24 },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sectionTitle: { ...TYPO.sectionLabel, marginBottom: 8 },
  counter: { fontSize: 13, fontWeight: '800', color: COLORS.text, ...TYPO.numeric },
  counterMuted: { color: COLORS.textMuted, fontWeight: '500' },
  row2: { flexDirection: 'row', gap: SPACING.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 4 },
  tile: {
    width: 88,
    height: 88,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceMuted,
  },
  tileImg: { width: '100%', height: '100%' },
  tileRemove: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(16,20,27,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverTag: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(16,20,27,0.68)',
    paddingVertical: 2,
    alignItems: 'center',
  },
  coverText: { color: COLORS.white, fontSize: 9.5, fontWeight: '700', letterSpacing: 0.3 },
  addTile: {
    width: 88,
    height: 88,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addTileText: { fontSize: 10.5, fontWeight: '600', color: COLORS.textSecondary },
});
