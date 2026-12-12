import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listenChats } from '../../service/chatService';
import { ChatSummary } from '../../types';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function ChatListScreen({ navigation }: any) {
  const { user } = useAuth();
  const { gutter } = useResponsive();
  const [chats, setChats] = useState<ChatSummary[]>([]);

  useEffect(() => {
    if (!user) return;
    return listenChats(user.uid, setChats);
  }, [user?.uid]);

  if (!user) return null;
  const visible = chats.filter((c) => c.lastMessage);

  return (
    <View style={styles.screen}>
      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={[
          styles.listContent,
          { maxWidth: LAYOUT.maxFeed, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
        ]}
        ListEmptyComponent={
          <EmptyState
            icon="chatbubbles-outline"
            title="Chưa có cuộc trò chuyện nào"
            subtitle="Vào trang sản phẩm và bấm Nhắn tin để trao đổi trực tiếp với người bán."
          />
        }
        renderItem={({ item }) => {
          const otherId = item.participants.find((p) => p !== user.uid)!;
          const otherName = item.names?.[otherId] ?? 'Người dùng';
          return (
            <Pressable
              style={({ hovered, pressed }: any) => [
                styles.row,
                webCursor,
                hovered && styles.rowHover,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() => navigation.navigate('ChatRoom', { otherId, otherName })}
            >
              <Avatar name={otherName} size={46} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{otherName}</Text>
                <Text numberOfLines={1} style={styles.last}>{item.lastMessage}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { paddingVertical: SPACING.md, gap: SPACING.sm },
  row: {
    flexDirection: 'row',
    padding: 14,
    gap: 12,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  rowHover: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryLight,
  },
  name: { fontWeight: '700', fontSize: 15, color: COLORS.text },
  last: { color: COLORS.textSecondary, fontSize: 13, marginTop: 3 },
});
