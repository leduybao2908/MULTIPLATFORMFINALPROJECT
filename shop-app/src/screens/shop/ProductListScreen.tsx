import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  TextInput,
  StyleSheet,
  Platform,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { listenProducts, deleteProduct } from '../../service/productService';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { confirmAction, notify } from '../../utils/dialog';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import ProductCard from '../../components/ProductCard';
import { SkeletonGrid } from '../../components/Skeleton';
import { Product } from '../../types';
import {
  COLORS,
  LAYOUT,
  MOTION,
  RADIUS,
  SPACING,
  TYPO,
  webCursor,
} from '../../theme';
import { useResponsive } from '../../utils/responsive';
import { useIncrementalList } from '../../utils/useIncrementalList';

type SortKey = 'default' | 'priceAsc' | 'priceDesc' | 'newest' | 'nameAsc';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'default', label: 'Phổ biến' },
  { key: 'newest', label: 'Mới nhất' },
  { key: 'priceAsc', label: 'Giá thấp' },
  { key: 'priceDesc', label: 'Giá cao' },
  { key: 'nameAsc', label: 'A–Z' },
];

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
  // null = chưa có phản hồi đầu tiên từ Firestore
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<SortKey>('default');
  const [focused, setFocused] = useState(false);
  const [fade] = useState(() => new Animated.Value(0));

  const loading = !ready;

  const columns = isDesktop ? 4 : isTablet ? 3 : 2;
  const gap = isTablet ? 18 : 12;
  const containerW = Math.min(width, LAYOUT.maxCatalog);
  const cardW = Math.floor((containerW - gutter * 2 - gap * (columns - 1)) / columns);
  const showSellerBar = can.manageProduct(role);

  useEffect(() => {
    return listenProducts(
      (list) => {
        setProducts(list);
        setReady(true);
        setFailed(false);
      },
      () => {
        setReady(true);
        setFailed(true);
      }
    );
  }, [reloadKey]);

  useEffect(() => {
    if (!ready) return;
    fade.setValue(0);
    const anim = Animated.timing(fade, {
      toValue: 1,
      duration: MOTION.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [ready, fade]);

  const categories = useMemo(() => {
    const agg = new Map<string, { count: number; image: string | null }>();
    products.forEach((p) => {
      const cur = agg.get(p.category) ?? { count: 0, image: null };
      cur.count += 1;
      if (!cur.image && p.images?.[0]) cur.image = p.images[0];
      agg.set(p.category, cur);
    });
    return [
      { key: 'all', label: 'Tất cả', count: products.length },
      ...[...agg.entries()].map(([key, v]) => ({ key, label: key, count: v.count })),
    ];
  }, [products]);

  const data = useMemo(() => {
    const q = norm(search.trim());
    const list = products.filter(
      (p) =>
        (category === 'all' || p.category === category) &&
        (!q || norm(p.name).includes(q))
    );

    switch (sort) {
      case 'priceAsc':
        return [...list].sort((a, b) => a.price - b.price);
      case 'priceDesc':
        return [...list].sort((a, b) => b.price - a.price);
      case 'newest':
        return [...list].sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      case 'nameAsc':
        return [...list].sort((a, b) => norm(a.name).localeCompare(norm(b.name)));
      default:
        return list;
    }
  }, [products, search, category, sort]);

  // Cuộn tới đâu render tới đó; đổi từ khóa/danh mục/sắp xếp thì quay về trang đầu.
  const pageSize = columns * 4;
  const { visible, hasMore, loadMore } = useIncrementalList(
    data,
    pageSize,
    `${search}|${category}|${sort}|${columns}`
  );

  const canEdit = (p: Product) => !!user && (p.sellerId === user.uid || role === 'admin');

  const onDelete = (p: Product) =>
    confirmAction('Xóa sản phẩm', `Xóa "${p.name}"? Không thể hoàn tác.`, 'Xóa', () =>
      deleteProduct(p.id).catch((e) => notify('Không xóa được', e.message))
    );

  if (loading) {
    return (
      <View style={styles.screen}>
        <SkeletonGrid columns={columns} cardW={cardW} gutter={gutter} />
      </View>
    );
  }

  const Header = (
    <View style={[styles.header, { maxWidth: LAYOUT.maxCatalog, paddingHorizontal: gutter }]}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Cửa hàng</Text>
          <Text style={styles.title}>Mua sắm</Text>
        </View>
        <Text style={styles.count}>
          {data.length}
          <Text style={styles.countMuted}> / {products.length}</Text>
        </Text>
      </View>

      <View style={styles.searchRow}>
        <View style={[styles.searchBox, focused && styles.searchBoxFocused]}>
          <Ionicons name="search" size={17} color={focused ? COLORS.primary : COLORS.textMuted} />
          <TextInput
            style={[
              styles.searchInput,
              Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
            ]}
            placeholder="Tìm theo tên sản phẩm"
            placeholderTextColor={COLORS.textMuted}
            value={search}
            onChangeText={setSearch}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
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
              <Ionicons name="close-circle" size={17} color={COLORS.textMuted} />
            </Pressable>
          )}
        </View>

        {showSellerBar && (
          <View style={styles.sellerActions}>
            <AppButton
              title="Thêm"
              icon="add"
              size="sm"
              onPress={() => navigation.navigate('AddProduct')}
              style={styles.sellerBtn}
            />
            <AppButton
              title="Excel"
              icon="document-text-outline"
              variant="outline"
              size="sm"
              onPress={() => navigation.navigate('ImportProducts')}
              style={styles.sellerBtn}
            />
          </View>
        )}
      </View>

      {showSellerBar && (
        <Pressable
          onPress={() => navigation.navigate('ManageProducts')}
          style={({ hovered }: any) => [styles.manageLink, webCursor, hovered && { backgroundColor: COLORS.surfaceMuted }]}
          accessibilityRole="button"
        >
          <Ionicons name="pricetags-outline" size={15} color={COLORS.primary} />
          <Text style={styles.manageLinkText}>Quản lý sản phẩm của tôi</Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.borderStrong} />
        </Pressable>
      )}

      {/* Danh mục: text tab với gạch chân, không dùng hộp */}
      <FlatList
        horizontal
        data={categories}
        keyExtractor={(c) => c.key}
        showsHorizontalScrollIndicator={false}
        style={styles.catList}
        contentContainerStyle={styles.catContent}
        renderItem={({ item }) => {
          const active = category === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setCategory(item.key)}
              style={({ hovered }: any) => [
                styles.catTab,
                webCursor,
                active && styles.catTabOn,
                !active && hovered && styles.catTabHover,
              ]}
            >
              <Text style={[styles.catText, active && styles.catTextOn]}>
                {item.label}
              </Text>
              <Text style={[styles.catCount, active && styles.catCountOn]}>
                {item.count}
              </Text>
            </Pressable>
          );
        }}
      />

      <View style={styles.sortRow}>
        <Text style={styles.sortLabel}>Sắp xếp</Text>
        <View style={styles.sortList}>
          {SORTS.map((s) => {
            const active = sort === s.key;
            return (
              <Pressable
                key={s.key}
                onPress={() => setSort(s.key)}
                style={({ hovered }: any) => [
                  styles.sortBtn,
                  webCursor,
                  hovered && !active && { opacity: 0.7 },
                ]}
              >
                <Text style={[styles.sortText, active && styles.sortTextOn]}>{s.label}</Text>
                {active && <View style={styles.sortUnderline} />}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <Animated.View style={{ flex: 1, opacity: fade }}>
        <FlatList
          key={columns}
          data={visible}
          numColumns={columns}
          keyExtractor={(p) => p.id}
          style={{ flex: 1, width: '100%' }}
          onEndReached={hasMore ? loadMore : undefined}
          onEndReachedThreshold={0.5}
          initialNumToRender={pageSize}
          windowSize={6}
          columnWrapperStyle={columns > 1 ? { gap } : undefined}
          ListHeaderComponent={Header}
          contentContainerStyle={{
            maxWidth: LAYOUT.maxCatalog,
            width: '100%',
            alignSelf: 'center',
            paddingHorizontal: gutter,
            paddingBottom: 36,
          }}
          ListEmptyComponent={
            failed ? (
              <EmptyState
                icon="cloud-offline-outline"
                title="Không tải được sản phẩm"
                subtitle="Kiểm tra kết nối mạng rồi thử lại."
                action={
                  <AppButton
                    title="Thử lại"
                    icon="refresh"
                    onPress={() => setReloadKey((k) => k + 1)}
                  />
                }
              />
            ) : (
              <EmptyState
                icon="bag-outline"
                title={
                  products.length === 0
                    ? 'Chưa có sản phẩm nào'
                    : 'Không tìm thấy sản phẩm phù hợp'
                }
                subtitle={
                  products.length > 0
                    ? 'Thử bỏ bộ lọc hoặc dùng từ khóa khác.'
                    : 'Sản phẩm mới từ người bán sẽ hiển thị tại đây.'
                }
                action={
                  products.length > 0 ? (
                    <AppButton
                      title="Bỏ bộ lọc"
                      icon="close-circle-outline"
                      variant="outline"
                      onPress={() => {
                        setSearch('');
                        setCategory('all');
                        setSort('default');
                      }}
                    />
                  ) : undefined
                }
              />
            )
          }
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              width={cardW}
              style={{ marginBottom: gap }}
              onPress={() => navigation.navigate('ProductDetail', { product: item })}
              onEdit={
                canEdit(item)
                  ? () => navigation.navigate('AddProduct', { product: item })
                  : undefined
              }
              onDelete={canEdit(item) ? () => onDelete(item) : undefined}
            />
          )}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: { width: '100%', alignSelf: 'center', paddingTop: SPACING.lg },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  eyebrow: {
    ...TYPO.sectionLabel,
    color: COLORS.primary,
    marginBottom: 4,
  },
  title: { ...TYPO.display, fontSize: 26 },
  count: {
    ...TYPO.title,
    fontSize: 17,
    color: COLORS.text,
    ...TYPO.numeric,
  },
  countMuted: { color: COLORS.textMuted, fontWeight: '500', fontSize: 13 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: SPACING.lg,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchBoxFocused: {
    borderColor: COLORS.primary,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: COLORS.text,
    paddingVertical: 0,
    letterSpacing: -0.1,
  },
  sellerActions: { flexDirection: 'row', gap: 8 },
  sellerBtn: { marginVertical: 0, minWidth: 96 },
  manageLink: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    alignSelf: 'flex-start', marginTop: SPACING.sm, paddingHorizontal: 10,
    minHeight: 34, borderRadius: RADIUS.pill,
  },
  manageLinkText: { ...TYPO.body, fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  catList: { marginTop: SPACING.lg, marginHorizontal: -0 },
  catContent: { gap: 18, paddingRight: 8 },
  catTab: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    paddingBottom: 7,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  catTabOn: { borderBottomColor: COLORS.text },
  catTabHover: { borderBottomColor: COLORS.borderStrong },
  catText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textMuted,
    letterSpacing: -0.1,
  },
  catTextOn: { color: COLORS.text, fontWeight: '700' },
  catCount: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, ...TYPO.numeric },
  catCountOn: { color: COLORS.textSecondary },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  sortLabel: { ...TYPO.sectionLabel, fontSize: 10 },
  sortList: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  sortBtn: { paddingBottom: 3, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  sortText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textMuted },
  sortTextOn: { color: COLORS.text, fontWeight: '700' },
  sortUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -1,
    height: 2,
    backgroundColor: COLORS.primary,
    borderRadius: 1,
  },
});
