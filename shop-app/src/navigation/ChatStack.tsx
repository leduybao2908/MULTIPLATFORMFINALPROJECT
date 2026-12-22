import React from 'react';
import { Pressable } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import ChatListScreen from '../screens/chat/ChatListScreen';
import ChatRoomScreen from '../screens/chat/ChatRoomScreen';
import { COLORS, HEADER_OPTIONS, webCursor } from '../theme';

const Stack = createNativeStackNavigator();

export default function ChatStack() {
  return (
    <Stack.Navigator screenOptions={HEADER_OPTIONS}>
      <Stack.Screen name="ChatList" component={ChatListScreen} options={{ title: 'Nhắn tin' }} />
      <Stack.Screen
        name="ChatRoom"
        component={ChatRoomScreen}
        options={({ route, navigation }: any) => ({
          title: route.params?.otherName ?? 'Trò chuyện',
          // Nút back luôn đưa về danh sách nhắn tin, kể cả khi mở từ
          // thông báo hoặc trang sản phẩm (stack có thể chứa màn khác).
          headerBackVisible: false,
          headerLeft: () => (
            <Pressable
              onPress={() => {
                // Có sẵn ChatList trong stack thì lùi về (giữ animation);
                // mở thẳng từ thông báo/sản phẩm thì đặt lại stack về danh sách.
                const routes: { name: string }[] = navigation.getState()?.routes ?? [];
                if (routes.some((r) => r.name === 'ChatList')) {
                  navigation.popTo('ChatList');
                } else {
                  navigation.reset({ index: 0, routes: [{ name: 'ChatList' }] });
                }
              }}
              hitSlop={10}
              style={({ hovered }: any) => [
                { padding: 4, marginLeft: -4, borderRadius: 8 },
                webCursor,
                hovered && { backgroundColor: COLORS.surfaceMuted },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Quay lại danh sách hội thoại"
            >
              <Ionicons name="chevron-back" size={24} color={COLORS.text} />
            </Pressable>
          ),
        })}
      />
    </Stack.Navigator>
  );
}
