import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listenNotifications, markAsRead } from '../../service/notificationService';
import { formatTimeAgo } from '../../utils/format';
import { AppNotification } from '../../types';
import EmptyState from '../../components/EmptyState';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

const ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  chat: 'chatbubble-ellipses-outline',
  order_seller: 'receipt-outline',
  order_buyer: 'cube-outline',
};

export default function NotificationScreen({ navigation }: any) {
  const { user } = useAuth();
  const { gutter } = useResponsive();
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!user) return;
    return listenNotifications(user.uid, setItems);
  }, [user?.uid]);

  const open = (n: AppNotification) => {
    if (!n.isRead) markAsRead(n.id).catch(() => {});
    if (n.type === 'chat' && n.fromId) {
      navigation.navigate('Chat', {
        screen: 'ChatRoom',
        params: { otherId: n.fromId, otherName: n.fromName || 'Người dùng' },
      });
    } else if (n.type === 'order_seller') {
      navigation.navigate('Account', { screen: 'SellerOrders' });
    } else if (n.type === 'order_buyer') {
      navigation.navigate('Account', { screen: 'MyOrders' });
    }
  };

  return (
    <View style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={[
          styles.listContent,
          { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
        ]}
        ListEmptyComponent={
          <EmptyState
            icon="notifications-off-outline"
            title="Chưa có thông báo nào"
            subtitle="Mọi cập nhật về đơn hàng, tin nhắn mới và duyệt người bán sẽ hiển thị tại đây."
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => open(item)}
            style={({ hovered, pressed }: any) => [
              styles.row,
              webCursor,
              !item.isRead && styles.unread,
              hovered && { borderColor: COLORS.primaryBorder },
              pressed && { opacity: 0.9 },
            ]}
          >
            <View style={[styles.iconWrap, !item.isRead && styles.iconUnread]}>
              <Ionicons
                name={ICON[item.type] ?? 'notifications-outline'}
                size={20}
                color={COLORS.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body} numberOfLines={2}>{item.body}</Text>
              <Text style={styles.time}>{formatTimeAgo(item.createdAt)}</Text>
            </View>
            {!item.isRead && <View style={styles.dot} />}
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { paddingVertical: SPACING.md, gap: SPACING.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  unread: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primaryBorder,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconUnread: {
    backgroundColor: COLORS.surface,
  },
  title: { fontWeight: '700', fontSize: 15, color: COLORS.text },
  body: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 2 },
  time: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.primary },
});
