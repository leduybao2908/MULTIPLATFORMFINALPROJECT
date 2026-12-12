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
import { COLORS, HEADER_OPTIONS } from '../theme';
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

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }
    return listenNotifications(user.uid, (list) => setUnread(list.filter((n) => !n.isRead).length));
  }, [user?.uid]);

  const bottomPad = Platform.OS === 'web' ? 8 : Math.max(insets.bottom, 6);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopWidth: 1,
          borderTopColor: COLORS.border,
          height: 56 + bottomPad,
          paddingTop: 6,
          paddingBottom: bottomPad,
          ...(isTablet
            ? {
                paddingHorizontal: '14%',
              }
            : null),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 1,
        },
        tabBarBadgeStyle: {
          backgroundColor: COLORS.danger,
          color: COLORS.white,
          fontSize: 10,
          fontWeight: '700',
        },
        tabBarIcon: ({ color, size, focused }) => {
          const pair = ICONS[route.name];
          return (
            <Ionicons
              name={focused ? pair.active : pair.inactive}
              size={size - 1}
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
          tabBarBadge: unread > 0 ? unread : undefined,
        }}
      />
      <Tab.Screen name="Account" component={AccountStack} options={{ title: 'Cá nhân' }} />
    </Tab.Navigator>
  );
}
