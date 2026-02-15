/* 
  Screen listing meetups the current user has joined.
  Lets users view event details, open an event on the map, leave events,
  and see a modal with the full attendee list.
*/

import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
  Modal,
  Alert,
  ScrollView
} from 'react-native';
import { useEvents, getEventStatus } from '../../context/EventContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';


// ======================
// Attending Events State
// ======================

export default function AttendingEventsScreen() {
  const { events, selectEvent, leaveEvent } = useEvents();
  const { user } = useAuth();
  const router = useRouter();

  // Tracks which event's attendees we are viewing in the modal
  const [selectedEventForAttendees, setSelectedEventForAttendees] = useState<any>(null);

  // If user is not logged in, show a simple message instead of the list
  if (!user?._id) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>Please log in to view your attending meetups.</Text>
      </View>
    );
  }

  // Filter all events down to only those the current user is attending
  const attendingEvents = events.filter(ev =>
    ev.attendees?.some(a => a._id === user._id)
  );


  // ======================
  // Helper Functions
  // ======================

  // Convert  24h time into other format with AM/PM
  const formatTime12h = (time?: string) => {
    if (!time) return '';
    const [hStr, mStr] = time.split(':');
    const hours = parseInt(hStr, 10);
    if (isNaN(hours)) return time;
    const suffix = hours >= 12 ? 'PM' : 'AM';
    const displayHour = ((hours + 11) % 12) + 1;
    return `${displayHour}:${mStr} ${suffix}`;
  };


  // ======================
  // Navigation / Event Actions
  // ======================

  // Select an event in context and navigate back to the map underneath
  const handleViewOnMap = (event: any) => {
    selectEvent(event);
    router.back(); // map is underneath in stack; this slides back to it
  };

  // Confirm and process leaving an event for the current user
  const handleLeaveEvent = async (event: any) => {
    if (!user?._id) return;

    Alert.alert(
      'Leave Meetup',
      'Are you sure you want to leave this meetup?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveEvent(event._id, user._id);
              Alert.alert('Success', 'You have left the meetup');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to leave meetup');
            }
          },
        },
      ]
    );
  };


  // ======================
  // Attending Events Rendering
  // ======================

  return (
    <View style={styles.container}>
      {/* === Status Bar Set to White === */}
      <StatusBar style="light" />

      {/* Top header with back button + centered title */}
      <View style={styles.headerBar}>
        {/* Back button to map*/}
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButtonWrapper}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Image
            source={require('@/assets/images/backbutton.png')}
            style={styles.backIcon}
            resizeMode="contain"
          />
        </TouchableOpacity>

        {/* Centered header title */}
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Joined Meetups</Text>
        </View>

        {/* Spacer to balance header layout */}
        <View style={styles.headerRightSpacer} />
      </View>

      {/* === Empty State vs. Event List === */}
      {attendingEvents.length === 0 ? (
        <Text style={styles.empty}>You're not attending any meetups yet.</Text>
      ) : (
        <FlatList
          contentContainerStyle={{ paddingHorizontal: 15, paddingTop: 15 }}
          data={attendingEvents}
          keyExtractor={(item) => item._id?.toString() || Math.random().toString()}
          renderItem={({ item }) => (
            // === Single Event Card ===
            <View
              style={[
                styles.card,
                getEventStatus(item) === 'ongoing' && styles.ongoingCard,
              ]}
            >
              {/* Header Image */}
              {item.headerImage && (
                <Image 
                  source={{ uri: item.headerImage }} 
                  style={{ width: '100%', height: 150, borderRadius: 8, marginBottom: 12 }}
                  resizeMode="cover"
                />
              )}
              
              {/* Event Images Gallery */}
              {item.eventImages && item.eventImages.length > 0 && (
                <ScrollView horizontal style={{ marginBottom: 12 }} showsHorizontalScrollIndicator={false}>
                  {item.eventImages.map((uri: string, i: number) => (
                    <Image 
                      key={i} 
                      source={{ uri }} 
                      style={{ width: 100, height: 100, borderRadius: 6, marginRight: 8 }}
                      resizeMode="cover"
                    />
                  ))}
                </ScrollView>
              )}
              
              {/* Event title row, status badge, and color marker */}
              <View style={styles.titleRow}>
                <Text style={styles.title}>{item.title}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {getEventStatus(item) === 'ongoing' && (
                    <View style={styles.ongoingBadge}>
                      <Text style={styles.ongoingBadgeText}>🔴 LIVE</Text>
                    </View>
                  )}
                  <View
                    style={[
                      { backgroundColor: item.pinColor || '#ff6347' },
                    ]}
                  />
                </View>
              </View>

              {/* Date/time display with "ongoing" indicator */}
              {item.date && item.time ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Text style={styles.eventTimeDisplay}>
                    {item.date} at {formatTime12h(item.time)}
                  </Text>
                  {getEventStatus(item) === 'ongoing' && (
                    <Text style={styles.ongoingText}>• Ongoing Now</Text>
                  )}
                </View>
              ) : (
                <Text
                  style={[
                    styles.eventTimeDisplay,
                    { color: '#999', fontStyle: 'italic' },
                  ]}
                >
                  No date/time set
                </Text>
              )}

              {/* Host / creator name */}
              {item.creator ? (
                <Text style={styles.creator}>Hosted by {item.creator}</Text>
              ) : null}

              {/* Event description text */}
              <Text style={styles.desc}>{item.description}</Text>

              {/* Category tags */}
              {item.categories?.length ? (
                <View style={styles.tagsRow}>
                  {item.categories.map((cat: string, index: number) => (
                    <View key={`${item._id}-${cat}-${index}`} style={styles.tag}>
                      <Text style={styles.tagText}>{cat}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Attendees count + open attendees modal */}
              {item.attendees?.length ? (
                <TouchableOpacity onPress={() => setSelectedEventForAttendees(item)}>
                  <Text style={styles.attendees}>
                    👥 Attendees: {item.attendees.length} (tap to see)
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.attendees}>No attendees yet</Text>
              )}

              {/* Action buttons row: view on map + leave event */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.btn}
                  onPress={() => handleViewOnMap(item)}
                >
                  <Text style={styles.btnText}>View on Map</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btn, styles.leaveBtn]}
                  onPress={() => handleLeaveEvent(item)}
                >
                  <Text style={styles.btnText}>Leave</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      {/* === Attendees Modal === */}
      <Modal
        visible={selectedEventForAttendees !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedEventForAttendees(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal title */}
            <Text style={styles.modalTitle}>
              {selectedEventForAttendees?.title} - Attendees
            </Text>


            {/* Scrollable clickable attendee list */}
            {selectedEventForAttendees?.attendees?.length ? (
              <FlatList
                data={selectedEventForAttendees.attendees}
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedEventForAttendees(null);
                      router.push(`/(profile)/${item._id}`);
                    }}
                  >
                    <Text style={[styles.attendeeItem, { color: "#003C71", fontWeight: "600" }]}>
                      • {item.username}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            ) : (
              <Text style={styles.noAttendees}>No attendees yet</Text>
            )}


            {/* Close modal button */}
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setSelectedEventForAttendees(null)}
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}


// ======================
// Attending Events Styles
// ======================

const styles = StyleSheet.create({
  // === Root screen container ===
  container: { flex: 1, backgroundColor: '#dededeff' },

  // === Top header bar ===
  headerBar: {
    width: '100%',
    backgroundColor: '#003C71',
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },

  // === Back button wrapper ===
  backButtonWrapper: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  // === Back arrow icon ===
  backIcon: { width: 18, height: 18 },

  // === Centered header title container ===
  headerCenter: { flex: 1, alignItems: 'center' },

  // === Right-side spacer to balance layout ===
  headerRightSpacer: { width: 40 },

  // === Header title text ===
  headerTitle: { fontSize: 22, fontWeight: '700', color: '#F6C700' },

  // === Empty-state message text ===
  empty: { marginTop: 20, fontSize: 16, color: '#777', textAlign: 'center' },

  // === Event card container ===
  card: {
    backgroundColor: 'white',
    padding: 12,
    marginBottom: 12,
    borderRadius: 12,
    elevation: 2,
  },

  // === Ongoing event card highlight ===
  ongoingCard: {
    backgroundColor: '#E8F5E9',
    borderWidth: 2,
    borderColor: '#4CAF50',
  },

  // === Title row (title + status + color) ===
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  // === Event title text ===
  title: { fontSize: 18, fontWeight: '600', marginBottom: 4 },

  // === Event description text ===
  desc: { color: '#444', marginBottom: 6 },

  // === Event creator text ===
  creator: { fontStyle: 'italic', color: '#555', marginBottom: 4 },

  // === Date/time display text ===
  eventTimeDisplay: {
    fontSize: 14,
    color: '#444',
    marginBottom: 6,
    fontStyle: 'italic',
  },

  // === "LIVE" badge container ===
  ongoingBadge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },

  // === "LIVE" badge text ===
  ongoingBadgeText: { color: 'white', fontSize: 11, fontWeight: 'bold' },

  // === Ongoing status text ===
  ongoingText: { color: '#4CAF50', fontSize: 13, fontWeight: '600' },

  // === Tags row container ===
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 4 },

  // === Single tag pill ===
  tag: {
    backgroundColor: '#e0e0e0',
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginRight: 6,
    marginBottom: 4,
  },

  // === Tag text ===
  tagText: { fontSize: 12, color: '#333' },

  // === Attendees text ===
  attendees: { color: '#333', fontWeight: '600', marginTop: 4 },

  // === Action buttons row ===
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },

  // === Base button style ===
  btn: {
    backgroundColor: '#1976D2',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },

  // === Leave button override ===
  leaveBtn: { backgroundColor: '#FF9800' },

  // === Button text ===
  btnText: { color: 'white', fontWeight: 'bold' },

  // === Centered container (login required state) ===
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  // === Modal overlay backdrop ===
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // === Modal content card ===
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    width: '80%',
    maxHeight: '70%',
  },

  // === Modal title text ===
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15 },

  // === Single attendee row text ===
  attendeeItem: { fontSize: 14, paddingVertical: 6, color: '#333' },

  // === "No attendees" message ===
  noAttendees: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    paddingVertical: 20,
  },

  // === Modal close button ===
  closeBtn: {
    backgroundColor: '#1976D2',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 6,
    marginTop: 15,
    alignItems: 'center',
  },

  // === Modal close button text ===
  closeBtnText: { color: 'white', fontWeight: 'bold' },
});