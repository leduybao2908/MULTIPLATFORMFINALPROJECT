import React, { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import ProductListScreen from '../screens/shop/ProductListScreen';
import ProductDetailScreen from '../screens/shop/ProductDetailScreen';
import AddProductScreen from '../screens/shop/AddProductScreen';
import CheckoutScreen from '../screens/shop/CheckoutScreen';
import ImportProductsScreen from '../screens/shop/ImportProductsScreen';
import CartScreen from '../screens/shop/CartScreen';
import SellerProfileScreen from '../screens/shop/SellerProfileScreen';
import ManageProductsScreen from '../screens/shop/ManageProductsScreen';
import { useAuth } from '../context/AuthContext';
import { listenCart } from '../service/cartService';
import Pulse from '../components/Pulse';
import { COLORS, HEADER_OPTIONS, webCursor } from '../theme';

const Stack = createNativeStackNavigator();

function CartButton({ navigation }: any) {
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  const uid = user?.uid;
  const cartCount = uid ? count : 0;

  useEffect(() => {
    if (!uid) return;
    return listenCart(uid, (items) => setCount(items.length));
  }, [uid]);

  return (
    <Pressable
      onPress={() => navigation.navigate('Cart')}
      hitSlop={10}
      style={({ hovered }: any) => [
        {
          paddingHorizontal: 8,
          paddingVertical: 4,
          marginRight: 4,
          borderRadius: 8,
        },
        webCursor,
        hovered && { backgroundColor: COLORS.surfaceMuted },
      ]}
      accessibilityRole="button"
      accessibilityLabel={cartCount > 0 ? `Giỏ hàng, ${cartCount} sản phẩm` : 'Giỏ hàng'}
    >
      <Ionicons name="cart-outline" size={23} color={COLORS.text} />
      {cartCount > 0 && (
        <Pulse
          trigger={cartCount}
          scale={1.28}
          style={{
            position: 'absolute',
            top: -2,
            right: 0,
            minWidth: 17,
            height: 17,
            borderRadius: 9,
            paddingHorizontal: 4,
            backgroundColor: COLORS.danger,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: COLORS.white, fontSize: 10, fontWeight: '700' }}>{cartCount}</Text>
        </Pulse>
      )}
    </Pressable>
  );
}

export default function ShopStack() {
  return (
    <Stack.Navigator screenOptions={HEADER_OPTIONS}>
      <Stack.Screen
        name="ProductList"
        component={ProductListScreen}
        options={({ navigation }) => ({
          title: 'Mua sắm',
          headerRight: () => <CartButton navigation={navigation} />,
        })}
      />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} options={{ title: 'Chi tiết sản phẩm' }} />
      <Stack.Screen name="Cart" component={CartScreen} options={{ title: 'Giỏ hàng' }} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: 'Đặt hàng' }} />
      <Stack.Screen name="AddProduct" component={AddProductScreen} options={{ title: 'Thêm sản phẩm' }} />
      <Stack.Screen name="ImportProducts" component={ImportProductsScreen} options={{ title: 'Nhập từ Excel' }} />
      <Stack.Screen name="SellerProfile" component={SellerProfileScreen} options={{ title: 'Gian hàng' }} />
      <Stack.Screen name="ManageProducts" component={ManageProductsScreen} options={{ title: 'Sản phẩm của tôi' }} />
    </Stack.Navigator>
  );
}
