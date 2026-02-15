/* Displays the landing screen with login and signup options */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ImageBackground, Image, Animated, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import { useAuth } from '../context/AuthContext';
import env from '../env.json';

// Set up router - let screen navigate to login and registration pages
export default function IndexPage() {
  const router = useRouter();
  const { login, user, loading } = useAuth(); // Get loading state from AuthContext
  const [attemptedRedirect, setAttemptedRedirect] = useState(false);

  const [showLoading, setShowLoading] = useState(true);
  const slideAnim = useRef(new Animated.Value(0)).current;
  // Tune this to adjust distance the logo & title move up
  const offsetY = -110;

  useEffect(() => {
    if (showLoading) {
      setTimeout(() => {
        Animated.timing(slideAnim, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }).start(() => setShowLoading(false));
      }, 1200);
    }
  }, [showLoading]);

  // Auto-redirect to profile if user session is restored
  useEffect(() => {
    if (!loading && user) {
      console.log('Session restored, redirecting to profile...');
      router.replace("/(tabs)/viewProfile");
    }
  }, [loading, user]);

  const [fontsLoaded] = useFonts({
    DMSansBold: require('@/assets/fonts/DMSans-Bold.ttf'),
  });

  if (!fontsLoaded) {
    return null; // Wait until font is loaded
  }

  // Show loading screen while checking for saved session OR during animation
  if (showLoading || loading) {
    return (
      <View style={styles.background}>
        <Animated.View style={[styles.loadingCenter, {
          transform: [{
            translateY: slideAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, offsetY],
            })
          }]
        }]}>
          <Image
            source={require('@/assets/images/ucsc-meetup-logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.title}>UCSC Meetup</Text>
        </Animated.View>
      </View>
    );
  }

  // UI Rendering
  return (
    <View style={styles.background}>
      <View style={styles.overlay}>
        <Image
          source={require('@/assets/images/ucsc-meetup-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <View>
          <Text style={styles.title}>UCSC Meetup</Text>
        </View>

        <TouchableOpacity style={styles.button} onPress={() => router.push('/(auth)/login')}>
          <Text style={styles.buttonText}>Sign In</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.buttonOutline} onPress={() => router.push('/(auth)/registration')}>
          <Text style={styles.buttonOutlineText}>Create Account</Text>
        </TouchableOpacity>

        <Text style={styles.bottomText}>
          Version 1.0 | Privacy & Terms
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // === Full-screen background behind splash / landing content ===
  background: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#1f4569',
  },

  // === Main content overlay for logo + buttons on landing ===
  overlay: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    padding: 20,
    paddingTop: 10,
  },

  // === App logo image (used on splash + landing) ===
  logo: {
    width: 140,
    height: 140,
    alignSelf: 'center',
    marginBottom: -10,
    marginTop: 100,
  },

  // === App title text under logo ===
  title: {
    fontFamily: 'DMSansBold',
    fontSize: 45,
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: 10,
  },

  // === Center container for animated splash logo/title ===
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 335,
  },

  // === Primary "Sign In" button ===
  button: {
    backgroundColor: '#FFD700',
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 10,
    marginBottom: 15,
    width: '80%',
    marginTop: 40,
  },

  // === Primary button text ===
  buttonText: {
    color: '#00274C',
    fontSize: 18,
    textAlign: 'center',
    fontWeight: 'bold',
  },

  // === Secondary outline button ("Create Account") ===
  buttonOutline: {
    borderWidth: 2,
    borderColor: '#FFD700',
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 10,
    marginBottom: 15,
    width: '80%',
  },

  // === Outline button text ===
  buttonOutlineText: {
    color: '#FFD700',
    fontSize: 18,
    textAlign: 'center',
    fontWeight: 'bold',
  },

  // === Footer version + legal text at bottom of landing ===
  bottomText: {
    color: '#fff',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 340,
    marginBottom: 12,
    fontFamily: 'DMSans',
  },
});