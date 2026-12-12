import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  Image,
  ActivityIndicator,
  TextInput,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { listenProducts, deleteProduct } from '../../service/productService';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { formatPrice } from '../../utils/format';
import { confirmAction, notify } from '../../utils/dialog';
import AppButton from '../../components/AppButton';
import FilterTabs from '../../components/FilterTabs';
import EmptyState from '../../components/EmptyState';
import { Product } from '../../types';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

// Bỏ dấu tiếng Việt để tìm kiếm dễ hơn
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

export default function ProductListScreen({ navigation }: any) {
  const { user, role } = useAuth();
  const { width, isTablet, isDesktop, gutter } = useResponsive();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  const columns = isDesktop ? 4 : isTablet ? 3 : 2;
  const gap = isTablet ? 16 : 10;
  const containerW = Math.min(width, LAYOUT.maxCatalog);
  const cardW = Math.floor((containerW - gutter * 2 - gap * (columns - 1)) / columns);
  const showSellerBar = can.manageProduct(role);

  useEffect(
    () =>
      listenProducts(
        (list) => {
          setProducts(list);
          setLoading(false);
        },
        () => setLoading(false)
      ),
    []
  );

  const categories = useMemo(() => {
    const agg = new Map<string, { count: number; image: string | null }>();
    products.forEach((p) => {
      const cur = agg.get(p.category) ?? { count: 0, image: null };
      cur.count += 1;
      if (!cur.image && p.images?.[0]) cur.image = p.images[0];
      agg.set(p.category, cur);
    });
    return [
      { key: 'all', label: 'Tất cả', count: products.length, image: null },
      ...[...agg.entries()].map(([key, v]) => ({ key, label: key, count: v.count, image: v.image })),
    ];
  }, [products]);

  const data = useMemo(() => {
    const q = norm(search.trim());
    return products.filter(
      (p) =>
        (category === 'all' || p.category === category) &&
        (!q || norm(p.name).includes(q))
    );
  }, [products, search, category]);

  const canEdit = (p: Product) => !!user && (p.sellerId === user.uid || role === 'admin');

  const onDelete = (p: Product) =>
    confirmAction('Xóa sản phẩm', `Xóa "${p.name}"? Không thể hoàn tác.`, 'Xóa', () =>
      deleteProduct(p.id).catch((e) => notify('Không xóa được', e.message))
    );

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Thanh tìm kiếm & thao tác người bán (căn giữa theo khung maxCatalog) */}
      <View style={styles.topSurface}>
        <View
          style={[
            styles.topBar,
            { maxWidth: LAYOUT.maxCatalog, paddingHorizontal: gutter },
            isTablet && styles.topBarWide,
          ]}
        >
          <View style={[styles.searchBox, isTablet && { flex: 1 }]}>
            <Ionicons name="search" size={18} color={COLORS.textMuted} />
            <TextInput
              style={[
                styles.searchInput,
                Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
              ]}
              placeholder="Tìm sản phẩm..."
              placeholderTextColor={COLORS.textMuted}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              accessibilityLabel="Tìm kiếm sản phẩm"
            />
            {!!search && (
              <Pressable
                onPress={() => setSearch('')}
                hitSlop={10}
                style={webCursor}
                accessibilityLabel="Xóa từ khóa"
              >
                <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
              </Pressable>
            )}
          </View>

          {showSellerBar && (
            <View style={styles.sellerActions}>
              <AppButton
                title="Thêm sản phẩm"
                icon="add-circle-outline"
                size="sm"
                onPress={() => navigation.navigate('AddProduct')}
                style={styles.sellerBtn}
              />
              <AppButton
                title="Nhập Excel"
                icon="document-text-outline"
                variant="outline"
                size="sm"
                onPress={() => navigation.navigate('ImportProducts')}
                style={styles.sellerBtn}
              />
            </View>
          )}
        </View>
      </View>

      {/* Lọc theo danh mục */}
      <FilterTabs tabs={categories} active={category} onChange={setCategory} maxWidth={LAYOUT.maxCatalog} />

      <FlatList
        key={columns}
        data={data}
        numColumns={columns}
        keyExtractor={(p) => p.id}
        style={{ flex: 1, width: '100%' }}
        columnWrapperStyle={columns > 1 ? { gap } : undefined}
        contentContainerStyle={[
          styles.listContent,
          {
            maxWidth: LAYOUT.maxCatalog,
            width: '100%',
            alignSelf: 'center',
            paddingHorizontal: gutter,
            paddingTop: gap,
          },
        ]}
        ListEmptyComponent={
          <EmptyState
            icon="bag-outline"
            title={products.length === 0 ? 'Chưa có sản phẩm nào' : 'Không tìm thấy sản phẩm phù hợp'}
            subtitle={
              products.length > 0
                ? 'Thử xóa bộ lọc hoặc tìm bằng từ khóa khác.'
                : 'Sản phẩm mới từ người bán sẽ hiển thị tại đây.'
            }
          />
        }
        renderItem={({ item }) => {
          const soldOut = item.stock <= 0;
          return (
            <Pressable
              style={({ hovered, pressed }: any) => [
                styles.card,
                webCursor,
                { width: cardW, marginBottom: gap },
                hovered && styles.cardHover,
                pressed && { opacity: 0.92 },
              ]}
              onPress={() => navigation.navigate('ProductDetail', { product: item })}
            >
              <View style={styles.imgWrap}>
                {item.images?.[0] ? (
                  <Image source={{ uri: item.images[0] }} style={styles.img} resizeMode="cover" />
                ) : (
                  <View style={[styles.img, styles.noImg]}>
                    <Ionicons name="image-outline" size={32} color={COLORS.borderStrong} />
                  </View>
                )}

                {soldOut && (
                  <View style={styles.soldOut}>
                    <Text style={styles.soldOutText}>Hết hàng</Text>
                  </View>
                )}

                {canEdit(item) && (
                  <View style={styles.actions}>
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
                        navigation.navigate('AddProduct', { product: item });
                      }}
                    >
                      <Ionicons name="create-outline" size={16} color={COLORS.primary} />
                    </Pressable>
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
                        onDelete(item);
                      }}
                    >
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    </Pressable>
                  </View>
                )}
              </View>

              <View style={styles.body}>
                <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
                <Text style={styles.price}>{formatPrice(item.price)}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.seller} numberOfLines={1}>{item.sellerName}</Text>
                  {!soldOut && <Text style={styles.stock}>Còn {item.stock}</Text>}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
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
  topSurface: {
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  topBar: {
    width: '100%',
    gap: 8,
  },
  topBarWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    height: 42,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 0,
  },
  sellerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  sellerBtn: {
    marginVertical: 0,
    flex: 1,
    minWidth: 120,
  },
  listContent: {
    paddingBottom: 28,
  },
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
  soldOut: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(220,38,38,0.9)',
    paddingVertical: 5,
    alignItems: 'center',
  },
  soldOutText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 12,
  },
  actions: {
    position: 'absolute',
    top: 8,
    right: 8,
    gap: 6,
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  body: {
    padding: SPACING.md,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    minHeight: 40,
    color: COLORS.text,
  },
  price: {
    color: COLORS.price,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    gap: 6,
  },
  seller: {
    color: COLORS.textMuted,
    fontSize: 12,
    flex: 1,
  },
  stock: {
    color: COLORS.success,
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
