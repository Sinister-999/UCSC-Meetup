/* 
  Registration screen UI for creating a new UCSC Meetup account.
  Handles user input, calls the backend to register, and routes
  the user to the login screen after successful signup.
*/

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import env from '../../env.json';

// ======================
// Registration Screen State
// ======================

// Tracks username, email, password, and loading state while talking to backend
export default function RegistrationScreen() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // ======================
  // Registration Functions
  // ======================

  // Validate form, send registration request, and handle success/failure
  const handleRegister = async () => {
    // Basic front-end validation to avoid empty submissions
    if (!username || !email || !password) {
      Alert.alert('Missing Info', 'Please fill out all fields.');
      return;
    }

    try {
      setLoading(true);
      // Send data to backend to create user
      const response = await fetch(`${env.TEST_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      });

      const data = await response.json();
      setLoading(false);

      // Handling response - might reject for non-UCSC emails, 
      // duplicate emails, or missing fields
      if (!response.ok) {
        Alert.alert('Registration Failed', data.message || 'Something went wrong.');
        return;
      }

      // Success! Redirects to login
      Alert.alert('Success!', 'Your account has been created.');
      router.push('/login');
    } catch (error) {
      // Network / server error handling (no WiFi, wrong URL, server down)
      setLoading(false);
      if (error instanceof Error) {
        Alert.alert('Network Error', error.message);
      } else {
        Alert.alert('Network Error', 'Unable to connect to server.');
      }
    }
  };

  
  // ======================
  // Registration Screen Rendering
  // ======================

  return (
    <View style={styles.background}>
      {/* === Scrollable Content Wrapper (handles keyboard + small screens) === */}
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* === Logo and Title Header === */}
        <View style={styles.header}>
          {/* App logo */}
          <Image
            source={require('@/assets/images/ucsc-meetup-logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.welcomeText}>Welcome to</Text>
          <Text style={styles.title}>UCSC Meetup</Text>
        </View>

        {/* === Subtitle / Helper Text === */}
        <Text style={styles.subtitle}>
          Create your account to connect on campus
        </Text>

        {/* === Username Input Field === */}
        <TextInput
          style={styles.input}
          placeholder="Enter your username"
          placeholderTextColor="#ddd"
          value={username}
          onChangeText={setUsername}
        />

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

        {/* === Sign Up Button / Loading Spinner === */}
        {loading ? (
          <ActivityIndicator size="large" color="#FFD700" />
        ) : (
          <TouchableOpacity style={styles.button} onPress={handleRegister}>
            <Text style={styles.buttonText}>Sign Up</Text>
          </TouchableOpacity>
        )}

        {/* === Link Back to Login Screen === */}
        <TouchableOpacity onPress={() => router.push('/login')}>
          <Text style={styles.linkText}>
            Already have an account? Sign in
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}


// ======================
// Registration Screen Styles
// ======================

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#1f4569',
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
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
  welcomeText: {
    fontSize: 16,
    color: '#E5ECF5',
    textAlign: 'center',
    marginBottom: 2,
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
    marginBottom: 35,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FFD700',
    marginBottom: 20,
    width: '100%',
    color: '#fff',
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
  linkText: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 15,
    textDecorationLine: 'underline',
    marginTop: 10,
  },
});
