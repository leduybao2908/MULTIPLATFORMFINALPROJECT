import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { listenSellerProducts } from '../../service/productService';
import { notify } from '../../utils/dialog';
import Avatar from '../../components/Avatar';
import ProductCard from '../../components/ProductCard';
import EmptyState from '../../components/EmptyState';
import Skeleton from '../../components/Skeleton';
import { Product } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function SellerProfileScreen({ route, navigation }: any) {
  const { sellerId, sellerName } = route.params;
  const { user, role } = useAuth();
  const { width, isTablet, isDesktop, gutter } = useResponsive();
  const [products, setProducts] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);

  const columns = isDesktop ? 4 : isTablet ? 3 : 2;
  const gap = isTablet ? 16 : 10;
  const containerW = Math.min(width, LAYOUT.maxCatalog);
  const cardW = Math.floor((containerW - gutter * 2 - gap * (columns - 1)) / columns);

  useEffect(() => {
    return listenSellerProducts(sellerId, (list) => {
      setProducts(list);
      setReady(true);
    });
  }, [sellerId]);

  const contact = () => {
    if (!can.chat(role)) {
      return navigation.getParent()?.navigate('Account', { screen: 'Login' });
    }
    if (user?.uid === sellerId) return notify('Đây là gian hàng của bạn');
    navigation.getParent()?.navigate('Chat', {
      screen: 'ChatRoom',
      params: { otherId: sellerId, otherName: sellerName },
    });
  };

  return (
    <View style={styles.screen}>
      <View style={styles.headerWrap}>
        <View
          style={[
            styles.header,
            { maxWidth: LAYOUT.maxCatalog, paddingHorizontal: gutter },
            isTablet && styles.headerWide,
          ]}
        >
          <Avatar name={sellerName} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{sellerName}</Text>
            <Text style={styles.meta}>
              {products.length} sản phẩm đang bán
            </Text>
          </View>
          {user?.uid !== sellerId && (
            <Pressable
              onPress={contact}
              style={({ hovered, pressed }: any) => [
                styles.chatBtn,
                webCursor,
                hovered && { backgroundColor: COLORS.primaryHover },
                pressed && { opacity: 0.9 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Nhắn tin cho ${sellerName}`}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={17} color={COLORS.white} />
              <Text style={styles.chatText}>Nhắn tin</Text>
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        key={columns}
        data={products}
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
          !ready ? (
            <View style={[styles.row, { gap }]}>
              {Array.from({ length: columns }).map((_, i) => (
                <Skeleton key={i} style={{ width: cardW, height: cardW + 90, borderRadius: RADIUS.lg }} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="storefront-outline"
              title="Gian hàng chưa có sản phẩm"
              subtitle="Người bán này hiện không có sản phẩm nào đang bán."
            />
          )
        }
        renderItem={({ item }) => (
          <ProductCard
            product={item}
            width={cardW}
            style={{ marginBottom: gap }}
            onPress={() => navigation.navigate('ProductDetail', { product: item })}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  headerWrap: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: SPACING.md,
  },
  headerWide: { gap: 18, paddingVertical: SPACING.lg },
  name: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  meta: { color: COLORS.textMuted, fontSize: 13, marginTop: 3 },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primary,
  },
  chatText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  listContent: { paddingBottom: 32 },
  row: { flexDirection: 'row' },
});
