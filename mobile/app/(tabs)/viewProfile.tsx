/*
Profile screen showing the logged-in user's info, avatar, and event lists.
Fetches the latest profile from the backend whenever the screen is focused and
lets users jump to the edit profile screen.
*/

import { 
    View, 
    Text, 
    Image, 
    ScrollView, 
    StyleSheet, 
    ActivityIndicator,
    TouchableOpacity 
} from "react-native";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import { useRouter, useFocusEffect } from "expo-router";
import env from "../../env.json";
import { registerNotifs } from "@/hooks/push-notifs";
import { useEvents } from '../../context/EventContext';

export default function ProfileScreen() {
  const { user, token } = useAuth();
  const { selectEvent } = useEvents();
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

useEffect(() => {
  if (user && user._id) {
    // register for notifications if needed after log in
    registerNotifs(user._id)
      .then(token => {
        console.log('Push token saved to backend:', token);
      })
      .catch(err => {
        console.error('Failed to register for push notifications:', err);
      });
  }
}, [user]);

  // Fetch logged-in user's profile from backend
 // Auto-refresh profile whenever the screen is focused (helps if profile is edited)
  useFocusEffect(
    useCallback(() => {
      const fetchProfile = async () => {
        try {
          const res = await fetch(`${env.TEST_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });

          const data = await res.json();
          setProfile(data.user);
        } catch (e) {
          console.log("Profile fetch error:", e);
        } finally {
          setLoading(false);
        }
      };

      if (token) fetchProfile();
    }, [token])
  );

  // Function that goes to the event when pressed
  const handleGoToEventOnMap = (event: any) => {
    selectEvent(event);              // put event into global context
    router.push('/(tabs)/map');      // go to map; MapScreen centers on selectedEvent
  };

  if (loading || !profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#003C71" />
      </View>
    );
  }

   return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 80 }}>

      {/* Header Section */}
      <View style={styles.header}>
        {/* Top row: back button + username/email */}
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/map')}
            style={styles.backButtonWrapper}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Image
              source={require('@/assets/images/backbutton.png')}
              style={styles.backIcon}
              resizeMode="contain"
            />
          </TouchableOpacity>

          <View style={styles.headerTitleCenter}>
            <Text style={styles.username}>{profile.username}</Text>
            <Text style={styles.email}>{profile.email}</Text>
          </View>

          {/* spacer to keep title centered */}
          <View style={styles.headerRightSpacer} />
        </View>

        {/* Avatar below the title row */}
        <Image
          source={{
            uri:
              profile.profileImage ||
              "https://upload.wikimedia.org/wikipedia/commons/a/ac/Default_pfp.jpg",
          }}
          style={styles.profilePic}
        />

        <TouchableOpacity 
          style={styles.editButton}
          onPress={() => router.push("/(profile)/profile")}
        >
          <Text style={styles.editButtonText}>Edit Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Info Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About Me</Text>

        <View style={styles.infoCard}>
          <Text style={styles.label}>Bio</Text>
          <Text style={styles.value}>{profile.bio || "No bio yet."}</Text>

          <Text style={styles.label}>Gender</Text>
          <Text style={styles.value}>{profile.gender || "Not specified"}</Text>

          <Text style={styles.label}>College</Text>
          <Text style={styles.value}>{profile.college || "Not specified"}</Text>
        </View>
      </View>

      {/* Created Events Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>My Meetups</Text>

        {profile.createdEvents?.length === 0 ? (
          <View style={styles.infoCard}>
            <Text style={styles.placeholder}>
              You haven't created any events yet.
            </Text>
          </View>
        ) : (
          profile.createdEvents.map((event: any) => (
            <TouchableOpacity
              key={event._id}
              style={styles.eventCard}
              onPress={() => handleGoToEventOnMap(event)} 
            >
              <Text style={styles.eventTitle}>{event.title}</Text>
              <Text style={styles.eventDesc}>{event.description}</Text>

              {/* Categories (if present) */}
              {event.categories && event.categories.length > 0 && (
                <Text style={styles.eventCategories}>
                  📌 {event.categories.join(", ")}
                </Text>
              )}

              {/* Attendee Count */}
              <Text style={styles.eventAttendees}>
                👥 {event.attendees?.length || 0} attending
              </Text>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Attending Events Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Joined Meetups</Text>

        {profile.attendingEvents?.length === 0 ? (
          <View style={styles.infoCard}>
            <Text style={styles.placeholder}>
              You aren’t attending any events yet.
            </Text>
          </View>
        ) : (
          profile.attendingEvents.map((event: any) => (
            <TouchableOpacity
              key={event._id}
              style={styles.eventCard}
              onPress={() => handleGoToEventOnMap(event)} 
            >
              <Text style={styles.eventTitle}>{event.title}</Text>
              <Text style={styles.eventDesc}>{event.description}</Text>

              {/* Categories */}
              {event.categories && event.categories.length > 0 && (
                <Text style={styles.eventCategories}>
                  📌 {event.categories.join(", ")}
                </Text>
              )}

              {/* Attendee Count */}
              <Text style={styles.eventAttendees}>
                👥 {event.attendees?.length || 0} attending
              </Text>
            </TouchableOpacity>
          ))
        )}
      </View>

    </ScrollView>
  );
}


const styles = StyleSheet.create({
  // === Main scrollable container background ===
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  // === Centered loading state container ===
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },

  // === Header area with blue background, avatar, and edit button ===
  header: {
    width: '100%',
    backgroundColor: '#003C71', // UCSC Blue
    paddingTop: 65,
    paddingVertical: 24,
    alignItems: 'center',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    marginBottom: 24,
  },

  // === Top row inside header: back button + username/email + spacer ===
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 16,
    marginBottom: 12,
  },

  // === Back button container with generous tap area ===
  backButtonWrapper: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  // === Back arrow icon ===
  backIcon: {
    width: 18,
    height: 18,
  },

  // === Center column for username/email in header ===
  headerTitleCenter: {
    flex: 1,
    alignItems: 'center',
  },

  // === Right-side spacer to keep title visually centered ===
  headerRightSpacer: {
    width: 40,
  },

  // === Profile avatar image ===
  profilePic: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#F6C700', // UCSC Gold
    marginBottom: 12,
  },

  // === Username text under header title row ===
  username: {
    fontSize: 26,
    fontWeight: '700',
    color: '#F6C700', // UCSC Gold
    marginTop: 4,
  },

  // === Email text under username ===
  email: {
    fontSize: 14,
    color: '#E5E7EB', // lighter gray
    marginBottom: 12,
  },

  // === "Edit Profile" pill button ===
  editButton: {
    backgroundColor: '#F6C700',
    paddingVertical: 8,
    paddingHorizontal: 22,
    borderRadius: 20,
    marginTop: 10,
  },

  // === "Edit Profile" button text ===
  editButtonText: {
    color: '#003C71',
    fontWeight: '700',
    fontSize: 16,
  },

  // === Generic section wrapper (About, Created, Attending) ===
  section: {
    width: '100%',
    paddingHorizontal: 16,
    marginBottom: 20,
  },

  // === Section title text (e.g., About Me) ===
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1D2A32',
    marginBottom: 12,
  },

  // === Card container for profile info and empty states ===
  infoCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },

  // === Field label inside info card (Bio, Gender, College) ===
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 8,
  },

  // === Value text for profile fields ===
  value: {
    fontSize: 16,
    color: '#111',
    marginBottom: 6,
  },

  // === Placeholder text for empty sections ===
  placeholder: {
    fontSize: 15,
    fontStyle: 'italic',
    color: '#6B7280',
  },

  // === Card for each event row in Created/Attending lists ===
  eventCard: {
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },

  // === Event title text ===
  eventTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#003C71',
    marginBottom: 4,
  },

  // === Event description text ===
  eventDesc: {
    fontSize: 14,
    color: '#444',
    marginBottom: 6,
  },

  // === Event time text (unused currently but kept for future use) ===
  eventTime: {
    fontSize: 12,
    color: '#555',
    marginTop: 4,
    fontStyle: 'italic',
  },

  // === Event categories text line ===
  eventCategories: {
    fontSize: 13,
    color: '#555',
    marginBottom: 6,
    fontStyle: 'italic',
  },

  // === Event attendees count text ===
  eventAttendees: {
    fontSize: 13,
    color: '#333',
    marginTop: 4,
    fontWeight: '600',
  },
});