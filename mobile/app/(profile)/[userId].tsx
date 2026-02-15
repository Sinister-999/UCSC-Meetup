/* Displays other user's profiles (for viewing profiles through
attendance list) */

import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { useEvents } from '../../context/EventContext';
import { useEffect, useState } from "react";

export default function OtherUserProfile() {
  const { userId } = useLocalSearchParams();
  const { fetchUserProfile } = useAuth();
  const router = useRouter();
  const { selectEvent } = useEvents();

  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProfile = async () => {
      if (!userId) return;

      try {
        const data = await fetchUserProfile(userId as string);
        setProfile(data);
      } catch (e) {
        console.log("Failed to load profile:", e);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [userId]);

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

  // UI Rendering
  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 80 }}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButtonWrapper}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Image
            source={require('@/assets/images/blackbackbutton.png')}
            style={styles.backIcon}
            resizeMode="contain"
          />
        </TouchableOpacity>
        <Image
          source={{
            uri:
              profile.profileImage ||
              "https://upload.wikimedia.org/wikipedia/commons/a/ac/Default_pfp.jpg",
          }}
          style={styles.profilePic}
        />

        <Text style={styles.username}>{profile.username}</Text>

      </View>

      {/* About Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About {profile.username}</Text>

        <View style={styles.infoCard}>
          <Text style={styles.label}>Bio</Text>
          <Text style={styles.value}>{profile.bio || "No bio yet."}</Text>

          <Text style={styles.label}>Gender</Text>
          <Text style={styles.value}>{profile.gender || "Not specified"}</Text>

          <Text style={styles.label}>College</Text>
          <Text style={styles.value}>{profile.college || "Not specified"}</Text>
        </View>
      </View>

      {/* Created Events */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{profile.username}'s Created Events</Text>

        {profile.createdEvents?.length === 0 ? (
          <View style={styles.infoCard}>
            <Text style={styles.placeholder}>No created events yet.</Text>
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

              {event.categories && event.categories.length > 0 && (
                <Text style={styles.eventCategories}>
                  📌 {event.categories.join(", ")}
                </Text>
              )}

              <Text style={styles.eventAttendees}>
                👥 {event.attendees?.length || 0} attending
              </Text>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Attending Events */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{profile.username} is Attending</Text>

        {profile.attendingEvents?.length === 0 ? (
          <View style={styles.infoCard}>
            <Text style={styles.placeholder}>Not attending any events yet.</Text>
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

              {event.categories && event.categories.length > 0 && (
                <Text style={styles.eventCategories}>
                  📌 {event.categories.join(", ")}
                </Text>
              )}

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

/* ========= Styles (matches viewProfile.tsx styles) ========= */
const styles = StyleSheet.create({
  // === Root scroll container background ===
  container: { flex: 1, backgroundColor: "#f8fafc" },

  // === Back button hit area on the left ===
  backButtonWrapper: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  // === Back arrow icon size ===
  backIcon: {
    width: 18,
    height: 18,
  },

  // === Centered loader container while fetching profile ===
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },

  // === Blue header with avatar + username ===
  header: {
    width: "100%",
    backgroundColor: "#003C71",
    paddingVertical: 32,
    alignItems: "center",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    marginBottom: 24,
  },

  // === Profile avatar image (other user) ===
  profilePic: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "#F6C700",
    marginBottom: 12,
  },

  // === Username text under avatar ===
  username: {
    fontSize: 26,
    fontWeight: "700",
    color: "#F6C700",
    marginTop: 4,
  },

  // === Generic section wrapper (About, Created, Attending) ===
  section: {
    width: "100%",
    paddingHorizontal: 16,
    marginBottom: 20,
  },

  // === Section title (e.g., About John) ===
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1D2A32",
    marginBottom: 12,
  },

  // === Card container for info and empty-state messages ===
  infoCard: {
    backgroundColor: "white",
    padding: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },

  // === Field label inside info card (Bio, Gender, College) ===
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: 8,
  },

  // === Field value text ===
  value: {
    fontSize: 16,
    color: "#111",
    marginBottom: 6,
  },

  // === Placeholder text for no data cases ===
  placeholder: {
    fontSize: 15,
    fontStyle: "italic",
    color: "#6B7280",
  },

  // === Event card container for created/attending lists ===
  eventCard: {
    backgroundColor: "white",
    padding: 14,
    borderRadius: 14,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },

  // === Event title text ===
  eventTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#003C71",
    marginBottom: 4,
  },

  // === Event description text ===
  eventDesc: {
    fontSize: 14,
    color: "#444",
    marginBottom: 6,
  },

  // === Event categories text line ===
  eventCategories: {
    fontSize: 13,
    color: "#555",
    marginBottom: 6,
    fontStyle: "italic",
  },

  // === Event attendees count ===
  eventAttendees: {
    fontSize: 13,
    color: "#333",
    marginTop: 4,
    fontWeight: "600",
  },
});