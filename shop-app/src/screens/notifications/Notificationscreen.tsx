import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listenNotifications, markAsRead } from '../../service/notificationService';
import { formatTimeAgo } from '../../utils/format';
import { AppNotification } from '../../types';
import EmptyState from '../../components/EmptyState';
import { SkeletonRow } from '../../components/Skeleton';
import { Reveal } from '../../components/animations';
import { COLORS, LAYOUT, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';
import { useIncrementalList } from '../../utils/useIncrementalList';

const ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  chat: 'chatbubble-ellipses-outline',
  order_seller: 'receipt-outline',
  order_buyer: 'cube-outline',
  seller_approved: 'shield-checkmark-outline',
  seller_rejected: 'close-circle-outline',
};

export default function NotificationScreen({ navigation }: any) {
  const { user } = useAuth();
  const { gutter } = useResponsive();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const uid = user?.uid;
  const { visible, hasMore, loadMore } = useIncrementalList(items, 15);

  useEffect(() => {
    if (!uid) return;
    return listenNotifications(uid, (list) => {
      setItems(list);
      setLoading(false);
    });
  }, [uid]);

  const open = (n: AppNotification) => {
    if (!n.isRead) markAsRead(n.id).catch(() => {});
    if (n.type === 'chat' && n.fromId) {
      navigation.navigate('Chat', {
        screen: 'ChatRoom',
        params: { otherId: n.fromId, otherName: n.fromName || 'Người dùng' },
      });
    } else if (n.type === 'order_seller') {
      navigation.navigate('Account', {
        screen: 'SellerOrders',
        params: { focusOrderId: n.refId },
      });
    } else if (n.type === 'order_buyer') {
      navigation.navigate('Account', {
        screen: 'MyOrders',
        params: { focusOrderId: n.refId },
      });
    } else if (n.type === 'seller_approved' || n.type === 'seller_rejected') {
      navigation.navigate('Account', { screen: 'Profile' });
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, { paddingTop: SPACING.md }]}>
        <View style={{ width: '100%', maxWidth: LAYOUT.maxFeed, alignSelf: 'center', paddingHorizontal: gutter }}>
          <SkeletonRow rows={6} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={visible}
        keyExtractor={(n) => n.id}
        style={{ flex: 1, width: '100%' }}
        onEndReached={hasMore ? loadMore : undefined}
        onEndReachedThreshold={0.4}
        initialNumToRender={10}
        windowSize={9}
        contentContainerStyle={[
          styles.listContent,
          { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
        ]}
        ListEmptyComponent={
          <EmptyState
            icon="notifications-off-outline"
            title="Chưa có thông báo"
            subtitle="Cập nhật về đơn hàng, tin nhắn và duyệt người bán sẽ xuất hiện tại đây."
          />
        }
        renderItem={({ item, index }) => (
          <Reveal index={index} step={28}>
          <Pressable
            onPress={() => open(item)}
            style={({ hovered, pressed }: any) => [
              styles.row,
              webCursor,
              !item.isRead && styles.unread,
              hovered && softHover,
              pressed && { transform: [{ scale: 0.996 }] },
            ]}
          >
            <View style={[styles.side, !item.isRead && styles.sideUnread]} />
            <View style={styles.iconWrap}>
              <Ionicons
                name={ICON[item.type] ?? 'notifications-outline'}
                size={17}
                color={!item.isRead ? COLORS.primary : COLORS.textMuted}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.title, !item.isRead && styles.titleUnread]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.body} numberOfLines={2}>{item.body}</Text>
              <Text style={styles.time}>{formatTimeAgo(item.createdAt)}</Text>
            </View>
            {!item.isRead && <View style={styles.dot} />}
          </Pressable>
          </Reveal>
        )}
      />
    </View>
  );
}

const softHover = { backgroundColor: COLORS.surface };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { paddingVertical: SPACING.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 13,
    paddingRight: 4,
    paddingLeft: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  unread: { backgroundColor: COLORS.surface },
  side: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 2,
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  sideUnread: { backgroundColor: COLORS.primary },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceMuted,
  },
  title: { ...TYPO.body, fontSize: 14, fontWeight: '600', letterSpacing: -0.15 },
  titleUnread: { fontWeight: '800' },
  body: { ...TYPO.meta, fontSize: 12.5, lineHeight: 17 },
  time: { ...TYPO.meta, fontSize: 11 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
});
