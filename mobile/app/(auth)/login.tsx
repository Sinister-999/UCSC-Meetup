/* 
  Login screen UI for email/password and Google sign‑in. Handles calling the backend, 
  updating global auth state, and routing the user into the main tab navigation after 
  a successful login. 
*/

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri, useAuthRequest, exchangeCodeAsync } from 'expo-auth-session';
import env from '../../env.json';

WebBrowser.maybeCompleteAuthSession();

// ======================
// Login Screen State
// ======================

// Tracks email/password form values, loading spinner, and navigation/auth hooks
export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { login } = useAuth();

  // OAuth and Google auth configuration constants
  const CLIENT_ID = env.GOOGLE_CLIENT_ID
  const REDIRECT_URI = makeRedirectUri({ scheme: "com.ucscmeetup" });
  const SCOPES = ["openid", "https://www.googleapis.com/auth/userinfo.email"];
  const discovery = {
    authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenEndpoint: "https://oauth2.googleapis.com/token",
    revocationEndpoint: "https://accounts.google.com/o/oauth2/revoke",
  };

  // useAuthRequest returns the request object, latest response, and a function
  // to trigger the Google sign-in flow in a browser
  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId: CLIENT_ID,
      scopes: SCOPES,
      redirectUri: REDIRECT_URI,
    },
    discovery
  );


  // ======================
  // Google OAuth Effects & Functions
  // ======================
  
  // When Google responds, exchange the auth code for tokens,
  // send the ID token to the backend, then log the user in
  useEffect(() => {
    // This inner function name "handleGoogleLogin" shadows the email/password handler below
    const handleGoogleLogin = async () => {
      if (response?.type === "success") {
        const { code } = response.params;

        // Exchange Google auth code for access and ID tokens
        const tokenResponse = await exchangeCodeAsync(
          {
            clientId: CLIENT_ID,
            code,
            redirectUri: REDIRECT_URI,
            extraParams: { code_verifier: request?.codeVerifier! },
          },
          discovery
        );

        const idToken = tokenResponse.idToken;

        // Send Google ID token to backend for verification / user creation
        const backendRes = await fetch(`${env.TEST_URL}/api/auth/google-login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });

        // Log user into global auth context and route to profile tab
        const data = await backendRes.json();
        await login(data.user, data.token);
        Alert.alert('Welcome!', 'You are now logged in!');
        router.replace('/(tabs)/viewProfile');
      }
    };

    handleGoogleLogin();
  }, [response]);

  // ======================
  // Email/Password Functions
  // ======================

  // Validate email/password, send login request, and handle success/failure
  const handleGoogleLogin = async () => {
    // Basic front-end validation: require both fields
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password.');
      return;
    }

    try {
      // Send login request (POST request to backend)
      setLoading(true);
      const response = await fetch(`${env.TEST_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      // Handle backend response. Show an error if login fails.
      const data = await response.json();
      setLoading(false);

      // If backend rejects credentials, show error and exit early
      if (!response.ok) {
        Alert.alert('Login Failed', data.message || 'Invalid credentials.');
        return;
      }

  // Update global auth state (also persists to AsyncStorage)
  await login(data.user, data.token);

  Alert.alert('Welcome!', 'You are now logged in!');

  // Redirect to profile tab inside main tab navigator
  router.replace('/(tabs)/viewProfile');

    // Network / server error handling (no WiFi, wrong IP, server down)
    } catch (error) {
      setLoading(false);
      if (error instanceof Error) {
        Alert.alert('Network Error', error.message);
      } else {
        Alert.alert('Network Error', 'Unable to connect to server.');
      }
    }
  };

  
  // ======================
  // Login Screen Rendering
  // ======================

  return (
    <View style={styles.background}>
      {/* === App Logo & Title Header === */}
      <View style={styles.header}>
        {/* App logo */}
        <Image
          source={require('@/assets/images/ucsc-meetup-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        {/* App name branding */}
        <Text style={styles.title}>UCSC Meetup</Text>
      </View>

      {/* === Subtitle Tagline === */}
      <Text style={styles.subtitle}>Sign in to stay connected on campus</Text>

      {/* === Email Input Field === */}
      <TextInput
        style={styles.input}
        placeholder="Enter your email"
        placeholderTextColor="#ddd"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
      />

      {/* === Password Input Field === */}
      <TextInput
        style={styles.input}
        placeholder="Enter your password"
        placeholderTextColor="#ddd"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      {/* === Primary Login Button / Loading Spinner === */}
      {loading ? (
        // Show spinner while request is in-flight
        <ActivityIndicator size="large" color="#ffd700" />
      ) : (
        <TouchableOpacity style={styles.button} onPress={handleGoogleLogin}>
          <Text style={styles.buttonText}>Sign In</Text>
        </TouchableOpacity>
      )}

      {/* === Google Sign-in Button === */}
      <TouchableOpacity
        style={styles.googleButton}
        onPress={() => promptAsync()} // triggers Google OAuth flow
      >
        <Text style={styles.googleButtonText}>Sign in with Google</Text>
      </TouchableOpacity>

      {/* === Navigation to Registration Screen === */}
      <TouchableOpacity onPress={() => router.push('/registration')}>
        <Text style={styles.linkText}>Don’t have an account? Register here</Text>
      </TouchableOpacity>
    </View>
  );
}


// ======================
// Login Screen Styles
// ======================

const styles = StyleSheet.create({
  background: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    backgroundColor: '#1f4569',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  header: {
    alignItems: 'center',
    marginTop: 100,
    marginBottom: 10,
  },
  logo: {
    width: 140,
    height: 140,
    alignSelf: 'center',
    marginBottom: -10,
  },
  title: {
    fontFamily: 'DMSansBold',
    fontSize: 45,
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 40,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FFD700',
    marginBottom: 20,
    color: '#fff',
    width: '100%',
  },
  button: {
    backgroundColor: '#003366',
    paddingVertical: 14,
    borderRadius: 10,
    marginBottom: 20,
    width: '100%',
  },
  buttonText: {
    color: '#FFD700',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
  },
  googleButton: {
    backgroundColor: 'transparent',
    borderColor: '#FFD700',
    borderWidth: 2,
    paddingVertical: 14,
    borderRadius: 10,
    marginBottom: 20,
    width: '100%',
  },
  googleButtonText: {
    color: '#FFD700',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
  },
  linkText: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 15,
    textDecorationLine: 'underline',
    marginTop: 10,
  },
});
