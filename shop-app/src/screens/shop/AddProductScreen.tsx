import React, { useLayoutEffect, useState } from 'react';
import { ScrollView, View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { addProduct, updateProduct } from '../../service/productService';
import { pickImages } from '../../service/imageService';
import { notify } from '../../utils/dialog';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { Product } from '../../types';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

const MAX_IMAGES = 3;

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

  useLayoutEffect(() => {
    navigation.setOptions({ title: editing ? 'Sửa sản phẩm' : 'Thêm sản phẩm' });
  }, [editing]);

  if (!user || !can.manageProduct(role)) return null;

  const addFromLibrary = async () => {
    const left = MAX_IMAGES - images.length;
    if (left <= 0) return notify('Đã đủ ảnh', `Tối đa ${MAX_IMAGES} ảnh cho mỗi sản phẩm`);
    try {
      setPicking(true);
      const picked = await pickImages(left);
      setImages((prev) => [...prev, ...picked]);
    } catch (e: any) {
      notify('Lỗi', e.message);
    } finally {
      setPicking(false);
    }
  };

  const onSubmit = async () => {
    const p = Number(price);
    const s = Number(stock);
    if (!name.trim() || !p || p <= 0 || stock.trim() === '' || isNaN(s) || s < 0) {
      return notify('Thiếu thông tin', 'Nhập tên, giá (> 0) và số lượng hợp lệ');
    }
    const all = imageUrl.trim() ? [...images, imageUrl.trim()] : images;
    if (all.join('').length > 850_000) {
      return notify('Ảnh quá nặng', 'Hãy bỏ bớt ảnh hoặc chọn ảnh khác.');
    }
    try {
      setLoading(true);
      const common = {
        name: name.trim(),
        description: description.trim(),
        price: p,
        stock: Math.floor(s),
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
      <View style={styles.card}>
        <AppInput label="Tên sản phẩm" placeholder="Ví dụ: Áo thun cotton" value={name} onChangeText={setName} />

        <View style={styles.row2}>
          <AppInput
            label="Giá bán (VNĐ)"
            placeholder="150000"
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
            containerStyle={{ flex: 1 }}
          />
          <AppInput
            label="Tồn kho"
            placeholder="10"
            value={stock}
            onChangeText={setStock}
            keyboardType="numeric"
            containerStyle={{ flex: 1 }}
          />
        </View>

        <AppInput label="Danh mục" placeholder="Thời trang, Điện tử..." value={category} onChangeText={setCategory} />
        <AppInput
          label="Mô tả chi tiết"
          placeholder="Thông tin chất liệu, kích thước, bảo hành..."
          value={description}
          onChangeText={setDescription}
          multiline
          style={{ minHeight: 96, textAlignVertical: 'top' }}
        />

        <Text style={styles.label}>Ảnh sản phẩm ({images.length}/{MAX_IMAGES})</Text>
        {images.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbStrip}>
            {images.map((uri, i) => (
              <View key={i} style={styles.thumbWrap}>
                <Image source={{ uri }} style={styles.thumb} />
                <Pressable
                  style={[styles.remove, webCursor]}
                  hitSlop={8}
                  accessibilityLabel="Xóa ảnh"
                  onPress={() => setImages(images.filter((_, j) => j !== i))}
                >
                  <Ionicons name="close" size={14} color={COLORS.white} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}
        <AppButton
          title="Chọn ảnh từ thư viện"
          icon="images-outline"
          variant="outline"
          onPress={addFromLibrary}
          loading={picking}
        />
        <AppInput
          label="Hoặc dán link ảnh (tùy chọn)"
          placeholder="https://..."
          value={imageUrl}
          onChangeText={setImageUrl}
          autoCapitalize="none"
        />

        <View style={{ marginTop: SPACING.sm }}>
          <AppButton
            title={editing ? 'Lưu thay đổi' : 'Đăng sản phẩm'}
            icon="checkmark-outline"
            onPress={onSubmit}
            loading={loading}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingVertical: SPACING.lg, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  row2: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 8,
    marginBottom: 6,
  },
  thumbStrip: {
    paddingVertical: 6,
    gap: 10,
  },
  thumbWrap: {
    position: 'relative',
    marginRight: 6,
  },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
  },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
