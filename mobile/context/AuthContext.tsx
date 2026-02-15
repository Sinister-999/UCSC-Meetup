/* Creates an authentication state manager for the app. Keeps track of
   logged-in user, stores/retrieves JWT token, persists login state 
   between app launches, provides login() and logout() functions that
   screen can call */
import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TEST_URL } from "../env.json";

// Defines what a user object looks like throughout the app
interface User {
  _id: string;
  username: string;
  email: string;

  // Profile Info
  profileImage?: string;
  college?: string;
  gender?: string;
  bio?: string;

  // Event lists
  createdEvents: Event[];      
  attendingEvents: Event[];
}


interface AuthContextType {
  user: User | null; // Current user object
  token: string | null; // JWT string
  loading: boolean; // True while restoring from storage
  login: (userData: User, token: string) => Promise<void>; // Saves user + token
  logout: () => Promise<void>; // Clears user + token
  restoreSession: () => Promise<void>; // Loads saved session on app startup
  fetchUserProfile: (userId: string) => Promise<User | null>; // fetch a user's profile
}

// Create the context - global state container for authentication
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Custom hook to use context easily
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

interface Props {
  children: ReactNode;
}

// Wraps entire navigation layout in _layout.tsx. Manages 
// authentication state
export const AuthProvider = ({ children }: Props) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore user session from AsyncStorage when app starts
  // Keeps user logged in even after closing app
  const restoreSession = async () => {
    try {
      const storedUser = await AsyncStorage.getItem('user');
      const storedToken = await AsyncStorage.getItem('token');
      console.log("RESTORED USER:", storedUser); // TEMP
      if (storedUser && storedToken) {
        setUser(JSON.parse(storedUser));
        setToken(storedToken);
      }
    } catch (error) {
      console.error('Error restoring session:', error);
    } finally {
      setLoading(false);
    }
  };

  // Save user & token when logging in
  const login = async (userData: User, tokenValue: string) => {
    setUser(userData);
    setToken(tokenValue);
    await AsyncStorage.setItem('user', JSON.stringify(userData));
    await AsyncStorage.setItem('token', tokenValue);
    console.log("LOGIN USERDATA:", userData); // TEMP
  };

  // Clear everything on logout
  const logout = async () => {
    setUser(null);
    setToken(null);
    await AsyncStorage.removeItem('user');
    await AsyncStorage.removeItem('token');
  };

  const fetchUserProfile = async (userId: string): Promise<User | null> => {
    if (!token) return null;

    try {
      const res = await fetch(`${TEST_URL}/api/users/${userId}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`, // include JWT
        },
      });

      if (!res.ok) {
        console.error("Failed to fetch profile:", res.status);
        return null;
      }

      return await res.json();
    } catch (error) {
      console.error("Error fetching profile:", error);
      return null;
    }
  };

  // Check if user is already logged in
  useEffect(() => {
    restoreSession();
  }, []);

  // Provide context
  const value = { user, token, loading, login, logout, restoreSession, fetchUserProfile };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
