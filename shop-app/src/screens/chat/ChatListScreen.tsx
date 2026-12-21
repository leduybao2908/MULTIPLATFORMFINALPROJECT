import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { listenChats } from '../../service/chatService';
import { ChatSummary } from '../../types';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import { SkeletonList } from '../../components/Skeleton';
import { COLORS, LAYOUT, SPACING, TYPO, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function ChatListScreen({ navigation }: any) {
  const { user } = useAuth();
  const { gutter } = useResponsive();
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    return listenChats(uid, (list) => {
      setChats(list);
      setLoading(false);
    });
  }, [uid]);

  if (!user) return null;

  if (loading) {
    return (
      <View style={styles.screen}>
        <SkeletonList rows={5} />
      </View>
    );
  }

  const visible = chats.filter((c) => c.lastMessage);

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.header,
          { maxWidth: LAYOUT.maxFeed, paddingHorizontal: gutter },
        ]}
      >
        <Text style={styles.eyebrow}>Hộp thư</Text>
        <Text style={styles.title}>Nhắn tin</Text>
      </View>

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
                pressed && { transform: [{ scale: 0.995 }] },
              ]}
              onPress={() => navigation.navigate('ChatRoom', { otherId, otherName })}
            >
              <Avatar name={otherName} size={44} />
              <View style={styles.rowBody}>
                <Text style={styles.name} numberOfLines={1}>{otherName}</Text>
                <Text numberOfLines={1} style={styles.last}>{item.lastMessage}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.borderStrong} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: { width: '100%', alignSelf: 'center', paddingTop: SPACING.lg, paddingBottom: SPACING.md },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  title: { ...TYPO.display, fontSize: 23 },
  listContent: { paddingBottom: SPACING.xxl, gap: 1 },
  row: {
    flexDirection: 'row',
    paddingVertical: 13,
    paddingHorizontal: 2,
    gap: 12,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowHover: { backgroundColor: COLORS.surface },
  rowBody: { flex: 1, gap: 3 },
  name: { ...TYPO.body, fontSize: 14.5, fontWeight: '700', letterSpacing: -0.15 },
  last: { ...TYPO.meta, fontSize: 12.5 },
});
