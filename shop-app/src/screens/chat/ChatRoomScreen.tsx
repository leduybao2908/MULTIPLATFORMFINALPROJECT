import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { ensureChat, getChatId, listenMessages, sendMessage } from '../../service/chatService';
import { ChatMessage } from '../../types';
import { COLORS, LAYOUT, RADIUS, SPACING, webCursor } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function ChatRoomScreen({ route }: any) {
  const { otherId, otherName } = route.params;
  const { user } = useAuth();
  const { isTablet } = useResponsive();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const chatId = user ? getChatId(user.uid, otherId) : '';

  useEffect(() => {
    if (!user) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;

    ensureChat(chatId, { uid: user.uid, name: user.name }, { uid: otherId, name: otherName })
      .then(() => {
        if (!cancelled) unsub = listenMessages(chatId, setMessages);
      })
      .catch((e) => console.warn('ensureChat', e.message));

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [chatId]);

  if (!user) return null;

  const onSend = async () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    try {
      await sendMessage(
        chatId,
        { uid: user.uid, name: user.name },
        { uid: otherId, name: otherName },
        t
      );
    } catch (e: any) {
      console.warn('sendMessage', e.message);
    }
  };

  return (
    <View style={styles.outer}>
      <KeyboardAvoidingView
        style={[
          styles.frame,
          { maxWidth: LAYOUT.maxFeed },
          isTablet && styles.frameWide,
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => {
            const mine = item.senderId === user.uid;
            return (
              <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <Text style={[styles.msgText, mine ? styles.mineText : styles.theirsText]}>
                  {item.text}
                </Text>
              </View>
            );
          }}
        />
        <View style={styles.inputRow}>
          <TextInput
            style={[
              styles.input,
              Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
            ]}
            value={text}
            onChangeText={setText}
            placeholder="Nhập tin nhắn..."
            placeholderTextColor={COLORS.textMuted}
            returnKeyType="send"
            onSubmitEditing={onSend}
          />
          <Pressable
            onPress={onSend}
            accessibilityRole="button"
            accessibilityLabel="Gửi tin nhắn"
            style={({ pressed, hovered }: any) => [
              styles.send,
              webCursor,
              hovered && { backgroundColor: COLORS.primaryHover },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Ionicons name="send" size={18} color={COLORS.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
    backgroundColor: COLORS.bg,
  },
  frameWide: {
    backgroundColor: COLORS.surface,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  listContent: {
    padding: SPACING.md,
    gap: 6,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 4,
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderBottomLeftRadius: 4,
  },
  msgText: {
    fontSize: 15,
    lineHeight: 21,
  },
  mineText: { color: COLORS.white },
  theirsText: { color: COLORS.text },
  inputRow: {
    flexDirection: 'row',
    padding: 10,
    gap: 8,
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    minHeight: 42,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
