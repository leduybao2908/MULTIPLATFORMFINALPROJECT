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
  const [sending, setSending] = useState(false);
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
  }, [chatId, otherId, otherName, user]);

  if (!user) return null;

  const onSend = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setText('');
    try {
      setSending(true);
      await sendMessage(
        chatId,
        { uid: user.uid, name: user.name },
        { uid: otherId, name: otherName },
        t
      );
    } catch (e: any) {
      console.warn('sendMessage', e.message);
      setText(t);
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.outer}>
      <KeyboardAvoidingView
        style={[styles.frame, { maxWidth: LAYOUT.maxFeed }, isTablet && styles.frameWide]}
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
            placeholder="Viết tin nhắn"
            placeholderTextColor={COLORS.textMuted}
            returnKeyType="send"
            onSubmitEditing={onSend}
            multiline
          />
          <Pressable
            onPress={onSend}
            disabled={!text.trim() || sending}
            accessibilityRole="button"
            accessibilityLabel="Gửi tin nhắn"
            style={({ pressed, hovered }: any) => [
              styles.send,
              webCursor,
              hovered && text.trim() && { backgroundColor: COLORS.primaryHover },
              pressed && { transform: [{ scale: 0.94 }] },
              (!text.trim() || sending) && { opacity: 0.45 },
            ]}
          >
            <Ionicons name="arrow-up" size={18} color={COLORS.white} />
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
    padding: SPACING.lg,
    gap: 8,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.text,
    borderBottomRightRadius: 5,
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderBottomLeftRadius: 5,
  },
  msgText: {
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.1,
  },
  mineText: { color: COLORS.white },
  theirsText: { color: COLORS.text },
  inputRow: {
    flexDirection: 'row',
    padding: 10,
    paddingHorizontal: SPACING.md,
    gap: 8,
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
    maxHeight: 120,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  send: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
