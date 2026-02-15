/* Defines the bottom navigation bar for the app using Expo Router */
import { Tabs } from 'expo-router';
import React from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { HapticTab } from '@/components/haptic-tab';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/context/AuthContext';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { user } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },   // hide bottom tab bar
        tabBarButton: () => null,           // prevent rendering buttons
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
      }}
    >
      {!user ? (
        <Tabs.Screen
          name="index"
          options={{
            title: 'Login',
            tabBarIcon: ({ color }) => (
              <MaterialIcons name="vpn-key" size={28} color={color} />
            ),
          }}
        />
      ) : (
        <>
          <Tabs.Screen
            name="map"
            options={{
              title: 'Map',
              tabBarIcon: ({ color }) => (
                <MaterialIcons name="map" size={28} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="events"
            options={{
              title: 'Events',
              tabBarIcon: ({ color }) => (
                <MaterialIcons name="assignment" size={28} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="viewProfile"
            options={{
              title: 'Profile',
              tabBarIcon: ({ color }) => (
                <MaterialIcons name="account-circle" size={28} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="settings"
            options={{
              title: 'Settings',
              tabBarIcon: ({ color }) => (
                <MaterialIcons name="settings" size={28} color={color} />
              ),
            }}
          />
        </>
      )}
    </Tabs>
  );
}
