import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ShopStack from './ShopStack';
import SocialStack from './SocialStack';
import AccountStack from './AccountStack';
import ChatStack from './ChatStack';
import NotificationScreen from '../screens/notifications/Notificationscreen';
import LoginRequired from '../components/LoginRequired';
import { useAuth } from '../context/AuthContext';
import { listenNotifications } from '../service/notificationService';
import { COLORS, HEADER_OPTIONS, RADIUS } from '../theme';
import { useResponsive } from '../utils/responsive';

const Tab = createBottomTabNavigator();

const ICONS: Record<
  string,
  { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }
> = {
  Shop: { active: 'storefront', inactive: 'storefront-outline' },
  Social: { active: 'people', inactive: 'people-outline' },
  Chat: { active: 'chatbubbles', inactive: 'chatbubbles-outline' },
  Notifications: { active: 'notifications', inactive: 'notifications-outline' },
  Account: { active: 'person', inactive: 'person-outline' },
};

export default function MainTabs() {
  const { user, role } = useAuth();
  const isGuest = role === 'guest';
  const [unread, setUnread] = useState(0);
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    return listenNotifications(uid, (list) => setUnread(list.filter((n) => !n.isRead).length));
  }, [uid]);

  const unreadCount = uid ? unread : 0;
  const bottomPad = Platform.OS === 'web' ? 10 : Math.max(insets.bottom, 8);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.text,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopWidth: 1,
          borderTopColor: COLORS.border,
          height: 58 + bottomPad,
          paddingTop: 8,
          paddingBottom: bottomPad,
          ...(isTablet ? { paddingHorizontal: '16%' } : null),
        },
        tabBarLabelStyle: {
          fontSize: 10.5,
          fontWeight: '600',
          letterSpacing: -0.1,
          marginTop: 2,
        },
        tabBarBadgeStyle: {
          backgroundColor: COLORS.primary,
          color: COLORS.white,
          fontSize: 9.5,
          fontWeight: '700',
          minWidth: 16,
          height: 16,
          lineHeight: 16,
          borderRadius: RADIUS.pill,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarIcon: ({ color, size, focused }) => {
          const pair = ICONS[route.name];
          return (
            <Ionicons
              name={focused ? pair.active : pair.inactive}
              size={size - 2}
              color={color}
            />
          );
        },
      })}
    >
      <Tab.Screen name="Shop" component={ShopStack} options={{ title: 'Mua sắm' }} />
      <Tab.Screen name="Social" component={SocialStack} options={{ title: 'Cộng đồng' }} />
      <Tab.Screen
        name="Chat"
        component={isGuest ? LoginRequired : ChatStack}
        options={{
          title: 'Nhắn tin',
          headerShown: isGuest,
          ...HEADER_OPTIONS,
        }}
      />
      <Tab.Screen
        name="Notifications"
        component={isGuest ? LoginRequired : NotificationScreen}
        options={{
          title: 'Thông báo',
          headerShown: true,
          ...HEADER_OPTIONS,
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
        }}
      />
      <Tab.Screen name="Account" component={AccountStack} options={{ title: 'Cá nhân' }} />
    </Tab.Navigator>
  );
}
