import React from 'react';
import { View, Text, Image } from 'react-native';
import { COLORS } from '../theme';

// Bảng màu trầm, ghép với nền trung tính lạnh của app
const TONES = ['#3C5AA6', '#5B4B8A', '#8A4B5E', '#96601A', '#2F6B57', '#356B7A', '#5A6076'];

export const colorOf = (name = '') => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  return TONES[h % TONES.length];
};

export default function Avatar({
  name,
  size = 40,
  uri,
}: {
  name?: string;
  size?: number;
  uri?: string;
}) {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: COLORS.surfaceMuted,
        }}
        resizeMode="cover"
        accessibilityLabel={name ? `Ảnh đại diện của ${name}` : 'Ảnh đại diện'}
      />
    );
  }

  const initial = (name ?? '?').charAt(0).toUpperCase();

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colorOf(name),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: COLORS.white,
          fontWeight: '700',
          fontSize: size * 0.4,
          letterSpacing: -0.3,
        }}
      >
        {initial}
      </Text>
    </View>
  );
}
