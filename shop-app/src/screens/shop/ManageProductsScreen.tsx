import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { deleteProduct, listenManagedProducts, setProductActive } from '../../service/productService';
import { confirmAction, notify } from '../../utils/dialog';
import AppButton from '../../components/AppButton';
import EmptyState from '../../components/EmptyState';
import Skeleton from '../../components/Skeleton';
import { Product } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO, webCursor } from '../../theme';
import { formatPrice } from '../../utils/format';
import { useResponsive } from '../../utils/responsive';
import { useIncrementalList } from '../../utils/useIncrementalList';

type Filter = 'all' | 'active' | 'hidden';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'active', label: 'Đang bán' },
  { key: 'hidden', label: 'Đã ẩn' },
];

export default function ManageProductsScreen({ navigation }: any) {
  const { user, role } = useAuth();
  const { gutter } = useResponsive();
  const [products, setProducts] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !can.manageProduct(role)) return;
    return listenManagedProducts(
      user.uid,
      (list) => {
        setProducts(list);
        setReady(true);
        setFailed(false);
      },
      (error) => {
        console.warn('listenManagedProducts', error.message);
        setReady(true);
        setFailed(true);
      }
    );
  }, [user, role]);

  const data = useMemo(
    () => products.filter((p) => filter === 'all' || p.isActive === (filter === 'active')),
    [products, filter]
  );

  // Tải dần theo cuộn; đổi bộ lọc thì quay về trang đầu.
  const { visible, hasMore, loadMore } = useIncrementalList(data, 10, filter);

  if (!user || !can.manageProduct(role)) return null;

  const toggleActive = (product: Product) => {
    const nextActive = !product.isActive;
    setBusyId(product.id);
    setProductActive(product.id, nextActive)
      .catch((error) => notify('Không cập nhật được', error.message))
      .finally(() => setBusyId(null));
  };

  const remove = (product: Product) =>
    confirmAction(
      'Xóa sản phẩm',
      `Xóa vĩnh viễn “${product.name}”? Thao tác này không thể hoàn tác.`,
      'Xóa',
      () => {
        setBusyId(product.id);
        deleteProduct(product.id)
          .catch((error) => notify('Không xóa được', error.message))
          .finally(() => setBusyId(null));
      }
    );

  return (
    <View style={styles.screen}>
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        onEndReached={hasMore ? loadMore : undefined}
        onEndReachedThreshold={0.4}
        initialNumToRender={8}
        windowSize={7}
        contentContainerStyle={[
          styles.content,
          { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
        ]}
        ListHeaderComponent={
          <View>
            <Text style={styles.eyebrow}>Kênh người bán</Text>
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Sản phẩm của tôi</Text>
                <Text style={styles.subtitle}>{products.length} sản phẩm trong gian hàng</Text>
              </View>
              <AppButton
                title="Thêm"
                icon="add"
                size="sm"
                onPress={() => navigation.navigate('AddProduct')}
                style={styles.addButton}
              />
            </View>
            <View style={styles.filters}>
              {FILTERS.map((item) => {
                const active = filter === item.key;
                const count = item.key === 'all'
                  ? products.length
                  : products.filter((p) => p.isActive === (item.key === 'active')).length;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setFilter(item.key)}
                    style={({ hovered }: any) => [
                      styles.filter,
                      webCursor,
                      active && styles.filterActive,
                      !active && hovered && { borderColor: COLORS.borderStrong },
                    ]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
                    <Text style={[styles.filterCount, active && styles.filterTextActive]}>{count}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          !ready ? (
            <View style={styles.skeletons}>
              {[0, 1, 2].map((item) => <Skeleton key={item} style={styles.skeleton} />)}
            </View>
          ) : failed ? (
            <EmptyState
              icon="cloud-offline-outline"
              title="Không tải được sản phẩm"
              subtitle="Kiểm tra kết nối rồi mở lại màn hình quản lý."
            />
          ) : (
            <EmptyState
              icon="pricetag-outline"
              title={filter === 'hidden' ? 'Không có sản phẩm đã ẩn' : 'Chưa có sản phẩm'}
              subtitle={filter === 'all' ? 'Thêm sản phẩm đầu tiên vào gian hàng của bạn.' : 'Thay đổi bộ lọc để xem sản phẩm khác.'}
              action={filter === 'all' ? (
                <AppButton title="Thêm sản phẩm" icon="add" onPress={() => navigation.navigate('AddProduct')} />
              ) : undefined}
            />
          )
        }
        renderItem={({ item }) => {
          const busy = busyId === item.id;
          return (
            <View style={[styles.card, !item.isActive && styles.cardHidden]}>
              {item.images?.[0] ? (
                <Image source={{ uri: item.images[0] }} style={styles.image} />
              ) : (
                <View style={[styles.image, styles.noImage]}>
                  <Ionicons name="image-outline" size={22} color={COLORS.borderStrong} />
                </View>
              )}
              <View style={styles.details}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
                  <View style={[styles.status, item.isActive ? styles.statusActive : styles.statusHidden]}>
                    <Text style={[styles.statusText, item.isActive ? styles.statusTextActive : styles.statusTextHidden]}>
                      {item.isActive ? 'Đang bán' : 'Đã ẩn'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.price}>{formatPrice(item.price)}</Text>
                <Text style={styles.meta} numberOfLines={1}>{item.category} · Tồn kho: {item.stock}</Text>
                <View style={styles.actions}>
                  <Pressable
                    onPress={() => navigation.navigate('AddProduct', { product: item })}
                    style={({ hovered }: any) => [styles.action, webCursor, hovered && styles.actionHover]}
                    accessibilityRole="button"
                    accessibilityLabel={`Sửa ${item.name}`}
                  >
                    <Ionicons name="create-outline" size={15} color={COLORS.primary} />
                    <Text style={styles.editText}>Sửa</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => toggleActive(item)}
                    disabled={busy}
                    style={({ hovered }: any) => [styles.action, webCursor, hovered && styles.actionHover, busy && styles.disabled]}
                    accessibilityRole="button"
                    accessibilityLabel={item.isActive ? `Ẩn ${item.name}` : `Hiện ${item.name}`}
                  >
                    <Ionicons name={item.isActive ? 'eye-off-outline' : 'eye-outline'} size={15} color={COLORS.textSecondary} />
                    <Text style={styles.actionText}>{item.isActive ? 'Ẩn' : 'Hiện'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => remove(item)}
                    disabled={busy}
                    style={({ hovered }: any) => [styles.action, webCursor, hovered && styles.deleteHover, busy && styles.disabled]}
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa ${item.name}`}
                  >
                    <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                    <Text style={styles.deleteText}>Xóa</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingTop: SPACING.lg, paddingBottom: 36, gap: SPACING.md },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  title: { ...TYPO.display, fontSize: 24 },
  subtitle: { ...TYPO.meta, marginTop: 2 },
  addButton: { marginVertical: 0 },
  filters: { flexDirection: 'row', gap: 8, marginTop: SPACING.lg, marginBottom: SPACING.sm },
  filter: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.pill,
    paddingHorizontal: 12, paddingVertical: 7, backgroundColor: COLORS.surface,
  },
  filterActive: { borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primaryLight },
  filterText: { ...TYPO.body, fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  filterTextActive: { color: COLORS.primary, fontWeight: '700' },
  filterCount: { ...TYPO.meta, fontSize: 11, fontWeight: '700' },
  card: {
    flexDirection: 'row', gap: 12, padding: 10, marginBottom: 10,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: COLORS.border,
  },
  cardHidden: { opacity: 0.75 },
  image: { width: 88, height: 88, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceMuted },
  noImage: { alignItems: 'center', justifyContent: 'center' },
  details: { flex: 1, justifyContent: 'center', gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  name: { ...TYPO.body, flex: 1, fontSize: 13.5, lineHeight: 18, fontWeight: '700' },
  status: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: RADIUS.pill },
  statusActive: { backgroundColor: COLORS.successLight },
  statusHidden: { backgroundColor: COLORS.surfaceMuted },
  statusText: { fontSize: 9.5, fontWeight: '700' },
  statusTextActive: { color: COLORS.success },
  statusTextHidden: { color: COLORS.textMuted },
  price: { ...TYPO.numeric, fontSize: 14, fontWeight: '800', color: COLORS.text },
  meta: { ...TYPO.meta, fontSize: 11 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 5 },
  action: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    minHeight: 28, borderRadius: RADIUS.pill, paddingHorizontal: 9,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface,
  },
  actionHover: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primaryBorder },
  deleteHover: { backgroundColor: COLORS.dangerLight, borderColor: COLORS.dangerLight },
  editText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  actionText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  deleteText: { fontSize: 11, fontWeight: '600', color: COLORS.danger },
  disabled: { opacity: 0.5 },
  skeletons: { gap: 10 },
  skeleton: { height: 110, borderRadius: RADIUS.lg },
});
