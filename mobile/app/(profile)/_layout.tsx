// app/(profile)/_layout.tsx
import { Stack } from 'expo-router';

export default function ProfileLayout() {
  return (
    <Stack
      screenOptions={{
        animation: 'slide_from_right', // horizontal slide
        headerShown: false,
      }}
    >
      {/* view profile screen */}
      <Stack.Screen name="[userId]" />

      {/* edit profile screen (profile.tsx) */}
      <Stack.Screen name="profile" />
    </Stack>
  );
}
