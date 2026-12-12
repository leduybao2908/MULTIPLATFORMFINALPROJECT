import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import SocialFeedScreen from '../screens/social/SocialFeedScreen';
import CreatePostScreen from '../screens/social/CreatePostScreen';
import { HEADER_OPTIONS } from '../theme';

const Stack = createNativeStackNavigator();

export default function SocialStack() {
  const { user } = useAuth();
  return (
    <Stack.Navigator screenOptions={HEADER_OPTIONS}>
      <Stack.Screen name="SocialFeed" component={SocialFeedScreen} options={{ title: 'Cộng đồng' }} />
      {user && (
        <Stack.Screen name="CreatePost" component={CreatePostScreen} options={{ title: 'Tạo bài viết' }} />
      )}
    </Stack.Navigator>
  );
}
