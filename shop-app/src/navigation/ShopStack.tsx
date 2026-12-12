import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ProductListScreen from '../screens/shop/ProductListScreen';
import ProductDetailScreen from '../screens/shop/ProductDetailScreen';
import AddProductScreen from '../screens/shop/AddProductScreen';
import CheckoutScreen from '../screens/shop/CheckoutScreen';
import ImportProductsScreen from '../screens/shop/ImportProductsScreen';
import { HEADER_OPTIONS } from '../theme';

const Stack = createNativeStackNavigator();

export default function ShopStack() {
  return (
    <Stack.Navigator screenOptions={HEADER_OPTIONS}>
      <Stack.Screen name="ProductList" component={ProductListScreen} options={{ title: 'Mua sắm' }} />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} options={{ title: 'Chi tiết sản phẩm' }} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: 'Đặt hàng' }} />
      <Stack.Screen name="AddProduct" component={AddProductScreen} options={{ title: 'Thêm sản phẩm' }} />
      <Stack.Screen name="ImportProducts" component={ImportProductsScreen} options={{ title: 'Nhập từ Excel' }} />
    </Stack.Navigator>
  );
}
