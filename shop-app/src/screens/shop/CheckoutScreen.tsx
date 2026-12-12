import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, Pressable, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { placeOrder } from '../../service/orderService';
import { listenProduct } from '../../service/productService';
import { formatPrice } from '../../utils/format';
import { notify } from '../../utils/dialog';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { Product } from '../../types';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function CheckoutScreen({ route, navigation }: any) {
  const initial: Product = route.params.product;
  const { user } = useAuth();
  const { gutter } = useResponsive();
  const [product, setProduct] = useState<Product>(initial);
  const [qty, setQty] = useState(1);
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(
    () => listenProduct(initial.id, (p) => p && setProduct(p)),
    [initial.id]
  );

  // Số lượng chọn không được vượt kho
  useEffect(() => {
    setQty((q) => Math.min(Math.max(1, q), Math.max(product.stock, 1)));
  }, [product.stock]);

  if (!user) return null;

  const soldOut = product.stock <= 0;
  const change = (d: number) =>
    setQty((q) => Math.min(Math.max(1, q + d), Math.max(product.stock, 1)));

  const onSubmit = async () => {
    setError('');
    if (soldOut) return setError('Sản phẩm đã hết hàng');
    if (phone.trim().length < 9) return setError('Vui lòng nhập số điện thoại hợp lệ');
    if (!address.trim()) return setError('Vui lòng nhập địa chỉ nhận hàng');

    try {
      setLoading(true);
      await placeOrder({
        buyer: user,
        product,
        qty,
        address: address.trim(),
        phone: phone.trim(),
        note: note.trim(),
      });
      navigation.popToTop();
      navigation.navigate('Account', { screen: 'MyOrders' });
      notify('Đặt hàng thành công', 'Đơn hàng đã được gửi tới người bán.');
    } catch (e: any) {
      setError(e.message);
      notify('Không đặt được hàng', e.message);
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
      {/* Tóm tắt sản phẩm */}
      <View style={styles.card}>
        <View style={styles.prodRow}>
          {product.images?.[0] ? (
            <Image source={{ uri: product.images[0] }} style={styles.thumb} />
          ) : (
            <View style={[styles.thumb, styles.noImg]}>
              <Ionicons name="cube-outline" size={24} color={COLORS.textMuted} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
            <Text style={styles.meta}>Người bán: {product.sellerName}</Text>
            <Text style={styles.unitPrice}>
              {formatPrice(product.price)} · {soldOut ? 'Hết hàng' : `Còn ${product.stock}`}
            </Text>
          </View>
        </View>

        <View style={styles.qtyRow}>
          <Text style={styles.label}>Số lượng</Text>
          <View style={styles.stepper}>
            <Pressable
              style={({ hovered, pressed }: any) => [
                styles.stepBtn,
                webCursor,
                hovered && { backgroundColor: COLORS.border },
                pressed && { opacity: 0.75 },
              ]}
              onPress={() => change(-1)}
              accessibilityLabel="Giảm số lượng"
            >
              <Ionicons name="remove" size={18} color={COLORS.text} />
            </Pressable>
            <Text style={styles.qty}>{qty}</Text>
            <Pressable
              style={({ hovered, pressed }: any) => [
                styles.stepBtn,
                webCursor,
                hovered && { backgroundColor: COLORS.border },
                pressed && { opacity: 0.75 },
              ]}
              onPress={() => change(1)}
              accessibilityLabel="Tăng số lượng"
            >
              <Ionicons name="add" size={18} color={COLORS.text} />
            </Pressable>
          </View>
        </View>
      </View>

      {/* Thông tin giao hàng */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Thông tin nhận hàng</Text>
        <AppInput
          label="Số điện thoại"
          placeholder="Nhập số điện thoại liên hệ"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <AppInput
          label="Địa chỉ nhận hàng"
          placeholder="Số nhà, đường, phường/xã, quận/huyện..."
          value={address}
          onChangeText={setAddress}
          multiline
          style={{ minHeight: 76, textAlignVertical: 'top' }}
        />
        <AppInput
          label="Ghi chú (tùy chọn)"
          placeholder="Lời nhắn cho người bán"
          value={note}
          onChangeText={setNote}
        />
      </View>

      {/* Tổng thanh toán */}
      <View style={styles.card}>
        <View style={styles.totalRow}>
          <Text style={styles.label}>Tổng thanh toán</Text>
          <Text style={styles.total}>{formatPrice(product.price * qty)}</Text>
        </View>
        <View style={styles.codRow}>
          <Ionicons name="cash-outline" size={16} color={COLORS.success} />
          <Text style={styles.cod}>Thanh toán khi nhận hàng (COD)</Text>
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}

        <AppButton
          title="Xác nhận đặt hàng"
          icon="checkmark-circle-outline"
          onPress={onSubmit}
          loading={loading}
          disabled={soldOut}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingVertical: SPACING.lg, paddingBottom: 32, gap: SPACING.md },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  prodRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 68, height: 68, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceMuted },
  noImg: { alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  meta: { color: COLORS.textMuted, fontSize: 13, marginTop: 3 },
  unitPrice: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 4 },
  qtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderColor: COLORS.surfaceMuted,
  },
  label: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qty: { fontSize: 17, fontWeight: '700', minWidth: 28, textAlign: 'center', color: COLORS.text, fontVariant: ['tabular-nums'] },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { color: COLORS.price, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  codRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, marginBottom: 10 },
  cod: { color: COLORS.textSecondary, fontSize: 13 },
  error: {
    color: COLORS.danger,
    backgroundColor: COLORS.dangerLight,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '600',
  },
});
