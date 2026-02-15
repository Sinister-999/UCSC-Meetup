/* 
  Global app layout, including Authentication context, Event data 
  context, Navigation theme, Navigation stack (including (tabs) routes),
  status bar styling
*/

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider } from '../context/AuthContext';
import { EventProvider } from '../context/EventContext';

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AuthProvider>
      <EventProvider>
          <Stack screenOptions={{ headerShown: false }}> </Stack>
        <StatusBar style="auto" />
      </EventProvider>
    </AuthProvider>
  );
}
