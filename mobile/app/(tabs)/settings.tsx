/* Settings screen for user preferences and account management */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Switch,
  Image,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerNotifs } from '../../hooks/push-notifs';
import { StatusBar } from 'expo-status-bar';
import env from '../../env.json';

export default function SettingsScreen() {
  const { logout, user } = useAuth();
  const router = useRouter();
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [loading, setLoading] = useState(false);

  // Load notification preference on mount
  useEffect(() => {
    loadNotificationPreference();
  }, []);

  const loadNotificationPreference = async () => {
    try {
      const enabled = await AsyncStorage.getItem('notificationsEnabled');
      setNotificationsEnabled(enabled === 'true');
    } catch (error) {
      console.error('Error loading notification preference:', error);
    }
  };

  // Handle notification toggle
  const handleNotificationToggle = async (value: boolean) => {
    if (!user?._id) {
      Alert.alert('Error', 'You must be logged in to manage notifications');
      return;
    }

    setLoading(true);
    try {
      if (value) {
        // Enable notifications - register for push
        const token = await registerNotifs(user._id);
        if (token) {
          await AsyncStorage.setItem('notificationsEnabled', 'true');
          setNotificationsEnabled(true);
          Alert.alert('Success', 'Push notifications enabled!');
        } else {
          Alert.alert(
            'Error',
            'Failed to enable notifications. Please check app permissions.'
          );
        }
      } else {
        // Disable notifications - clear token from backend
        await fetch(`${env.TEST_URL}/api/notifications/token`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user._id }),
        });
        await AsyncStorage.setItem('notificationsEnabled', 'false');
        setNotificationsEnabled(false);
        Alert.alert('Success', 'Push notifications disabled');
      }
    } catch (error) {
      console.error('Error toggling notifications:', error);
      Alert.alert('Error', 'Failed to update notification settings');
    } finally {
      setLoading(false);
    }
  };

  // Handle logout
  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        onPress: async () => {
          await logout();
          router.push('/(auth)/login');
        },
        style: 'destructive',
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Dark blue header */}
      <View style={styles.headerBar}>
        {/* Left: back button with big invisible hitbox */}
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButtonWrapper}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Image
            source={require('../../assets/images/backbutton.png')}
            style={styles.backIcon}
            resizeMode="contain"
          />
        </TouchableOpacity>

        {/* Center: title */}
        <View style={styles.headerCenter}>
          <Text style={styles.header}>Settings</Text>
        </View>

        {/* Right: spacer to keep title centered */}
        <View style={styles.headerRightSpacer} />
      </View>

      {/* Thin yellow divider */}
      <View style={styles.headerDivider} />

      {/* Light grey body */}
      <View style={styles.body}>
        {/* Preferences Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PREFERENCES</Text>
          <View style={styles.settingItem}>
            <View style={styles.settingContent}>
              <IconSymbol size={20} name="bell.fill" color="#1f4569" />
              <Text style={styles.settingText}>Push Notifications</Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={handleNotificationToggle}
              disabled={loading}
              trackColor={{ false: '#ccc', true: '#4CAF50' }}
              thumbColor={notificationsEnabled ? '#fff' : '#f4f3f4'}
            />
          </View>
        </View>

        {/* About Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ABOUT</Text>
          <TouchableOpacity style={styles.settingItem}>
            <View style={styles.settingContent}>
              <IconSymbol size={20} name="info.circle.fill" color="#1f4569" />
              <Text style={styles.settingText}>About UCSC Meetup</Text>
            </View>
            <Text style={styles.settingArrow}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.settingItem}>
            <View style={styles.settingContent}>
              <IconSymbol size={20} name="doc.fill" color="#1f4569" />
              <Text style={styles.settingText}>Terms & Privacy</Text>
            </View>
            <Text style={styles.settingArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutBtnText}>Logout</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>Version 1.0 | Terms & Agreement</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // === Root screen container (dark blue background behind header/body) ===
  container: {
    flex: 1,
    backgroundColor: '#1f4569', // behind header
  },

  // === Top header bar (back button + title) ===
  headerBar: {
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#1f4569',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  // === Wrapper for back arrow icon with large tap area ===
  backButtonWrapper: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  // === Back arrow icon image ===
  backIcon: {
    width: 18,
    height: 18,
    tintColor: '#FFFFFF',
  },

  // === Center container to keep title centered between back + spacer ===
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },

  // === Right-side spacer matching back button width ===
  headerRightSpacer: {
    width: 40,
  },

  // === "Settings" title text ===
  header: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    fontFamily: 'DMSansBold',
  },

  // === Thin yellow divider under header ===
  headerDivider: {
    height: 2,
    backgroundColor: '#FFD700',
  },

  // === Main light body area that holds all sections ===
  body: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#F2F3F5',
  },

  // === Generic section wrapper (Preferences, About, Logout) ===
  section: {
    marginBottom: 24,
  },

  // === Section heading label (e.g., PREFERENCES, ABOUT) ===
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A5568',
    marginBottom: 8,
    textTransform: 'uppercase',
    fontFamily: 'DMSansBold',
  },

  // === Single row for a setting (icon + label + control/arrow) ===
  settingItem: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 10,
  },

  // === Left side of setting row: icon + label text ===
  settingContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // === Setting label text (e.g., Push Notifications) ===
  settingText: {
    fontSize: 16,
    color: '#0F172A',
    marginLeft: 12,
    fontWeight: '500',
    fontFamily: 'DMSansBold',
  },

  // === Chevron arrow on the right for navigable settings ===
  settingArrow: {
    fontSize: 20,
    color: '#9FB3D9',
  },

  // === Logout button row ===
  logoutBtn: {
    backgroundColor: '#D32F2F',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },

  // === Logout button label text ===
  logoutBtnText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
    fontFamily: 'DMSansBold',
  },

  // === Footer text (version + terms) at bottom of screen ===
  footerText: {
    marginTop: 300,
    marginBottom: 16,
    textAlign: 'center',
    fontSize: 12,
    color: '#A0AEC0',
    fontFamily: 'DMSansBold',
  },
});