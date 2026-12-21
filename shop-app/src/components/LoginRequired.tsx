import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AppButton from './AppButton';
import EmptyState from './EmptyState';
import { COLORS, LAYOUT, RADIUS } from '../theme';

export default function LoginRequired() {
  const navigation = useNavigation<any>();
  return (
    <View style={styles.outer}>
      <View style={styles.card}>
        <EmptyState
          icon="lock-closed-outline"
          title="Cần đăng nhập"
          subtitle="Đăng nhập để nhắn tin, nhận cập nhật đơn hàng và đồng bộ dữ liệu trên mọi thiết bị."
          action={
            <AppButton
              title="Đăng nhập"
              icon="arrow-forward"
              onPress={() => navigation.navigate('Account', { screen: 'Login' })}
            />
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: LAYOUT.maxAuth,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
