/* 
  This layout component defines the authentication stack for the app, grouping 
  and rendering the login and registration screens without headers.
*/

import { Stack } from 'expo-router';

// Group login and registration into a navigation stack
export default function AuthLayout() {
  // Return a stack navigator configured to hide the default header
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="registration" />
    </Stack>
  );
}
