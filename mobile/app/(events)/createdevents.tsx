/* 
  Screen listing meetups created by the current user.
  Lets creators view their events, open them on the map, edit details,
  and delete events they own via a modal editor.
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
  TextInput,
  ScrollView
} from 'react-native';
import { useEvents, getEventStatus } from '../../context/EventContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';


// ======================
// Created Events State
// ======================

export default function CreatedEventsScreen() {
  const { events, selectEvent, deleteEvent, updateEvent } = useEvents();
  const { user } = useAuth();
  const router = useRouter();

  // Tracks which event's attendees we are viewing in the modal
  const [selectedEventForAttendees, setSelectedEventForAttendees] = useState<any>(null);

  // Tracks which event is being edited and its editable field values
  const [editingEvent, setEditingEvent] = useState<any>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');

  // If user is not logged in, show a simple message
  if (!user?._id) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>Please log in to view your created meetups.</Text>
      </View>
    );
  }

  // Filter all events down to ones created by the current user
  const createdEvents = events.filter(ev => ev.creatorId === user._id);

  // ======================
  // Navigation / Event Actions
  // ======================

  // View event on the map tab and highlight it via context
  const handleViewOnMap = (event: any) => {
    selectEvent(event);
    router.push('/(tabs)/map');
  };

  // Start editing: populate edit fields with current event values
  const handleEditEvent = (event: any) => {
    setEditingEvent(event);
    setEditTitle(event.title);
    setEditDescription(event.description);
    setEditDate(event.date || '');
    setEditTime(event.time || '');
  };

  // Save edited fields back to backend / context
  const handleSaveEdit = async () => {
    if (!editingEvent || !user?.username) return;
    if (!editTitle.trim()) {
      Alert.alert('Error', 'Title is required');
      return;
    }

    try {
      await updateEvent(
        editingEvent._id,
        {
          title: editTitle,
          description: editDescription,
          date: editDate,
          time: editTime,
        },
        user.username
      );
      setEditingEvent(null);
      Alert.alert('Success', 'Event updated successfully');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update event');
    }
  };

  // Delete an event (creator-only permission check)
  const handleDeleteEvent = async (event: any) => {
    if (!user?.username) {
      Alert.alert('Error', 'You must be logged in to delete an event');
      return;
    }
    if (event.creator !== user.username) {
      Alert.alert('Permission Denied', 'Only the event creator can delete this event');
      return;
    }

    Alert.alert(
      'Delete Event',
      'Are you sure you want to delete this event?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteEvent(event._id, user.username, user._id);
              Alert.alert('Success', 'Event deleted successfully');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to delete event');
            }
          },
        },
      ]
    );
  };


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
  // Created Events Rendering
  // ======================

  return (
    <View style={styles.container}>
      {/* === Status Bar Styling === */}
      <StatusBar style="light" />

      {/* === Top Header Bar (Back + Title) === */}
      <View style={styles.headerBar}>
        {/* Back button to previous screen */}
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
          <Text style={styles.headerTitle}>My Meetups</Text>
        </View>

        {/* Spacer to balance layout */}
        <View style={styles.headerRightSpacer} />
      </View>

      {/* === Empty State vs. Created Events List === */}
      {createdEvents.length === 0 ? (
        <Text style={styles.empty}>You haven't created any meetup yet.</Text>
      ) : (
        <FlatList
          contentContainerStyle={{ paddingHorizontal: 15, paddingTop: 15 }}
          data={createdEvents}
          keyExtractor={(item) => item._id?.toString() || Math.random().toString()}
          renderItem={({ item }) => (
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
              
              {/* Title row with status badge + color swatch */}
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
                      styles.colorSwatch,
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

              {/* Event description */}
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
                  <Text style={styles.attendees}>👥 Attendees: {item.attendees.length} (tap to see)</Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.attendees}>No attendees yet</Text>
              )}

              {/* Action buttons: map + edit + delete */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.btn}
                  onPress={() => handleViewOnMap(item)}
                >
                  <Text style={styles.btnText}>View on Map</Text>
                </TouchableOpacity>

                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    style={[styles.btn, styles.editBtn]}
                    onPress={() => handleEditEvent(item)}
                  >
                    <Text style={styles.btnText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.btn, styles.deleteBtn]}
                    onPress={() => handleDeleteEvent(item)}
                  >
                    <Text style={styles.btnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        />
      )}

      {/* === Attendees Modal=== */}
      <Modal
        visible={selectedEventForAttendees !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedEventForAttendees(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{selectedEventForAttendees?.title} - Attendees</Text>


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
                    <Text style={[styles.attendeeItem, { color: '#003C71', fontWeight: '600' }]}>• {item.username}</Text>
                  </TouchableOpacity>
                )}
              />
            ) : (
              <Text style={styles.noAttendees}>No attendees yet</Text>
            )}


            <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedEventForAttendees(null)}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* === Edit Event Modal === */}
      <Modal
        visible={editingEvent !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingEvent(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>Edit Event</Text>

            {/* Scrollable edit form */}
            <ScrollView>
              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Event title"
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, { height: 80 }]}
                value={editDescription}
                onChangeText={setEditDescription}
                placeholder="Event description"
                multiline
              />

              <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={editDate}
                onChangeText={setEditDate}
                placeholder="2025-12-01"
              />

              <Text style={styles.label}>Time (HH:MM)</Text>
              <TextInput
                style={styles.input}
                value={editTime}
                onChangeText={setEditTime}
                placeholder="14:30"
              />
            </ScrollView>

            {/* Modal footer buttons: cancel + save */}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 15 }}>
              <TouchableOpacity
                style={[styles.closeBtn, { flex: 1, backgroundColor: '#999' }]}
                onPress={() => setEditingEvent(null)}
              >
                <Text style={styles.closeBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.closeBtn, { flex: 1 }]}
                onPress={handleSaveEdit}
              >
                <Text style={styles.closeBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}


// ======================
// Created Events Styles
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
  backButtonWrapper: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },

  // === Back arrow icon ===
  backIcon: { width: 18, height: 18 },

  // === Centered header title container ===
  headerCenter: { flex: 1, alignItems: 'center' },

  // === Right-side spacer to balance layout ===
  headerRightSpacer: { width: 40 },

  // === Header title text ===
  headerTitle: { fontSize: 22, fontWeight: '700', color: '#F6C700' },

  // === Empty-state message ===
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

  // === Color swatch for pin color ===
  colorSwatch: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#ccc',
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

  // === Event title text ===
  title: { fontSize: 18, fontWeight: '600', marginBottom: 4 },

  // === Event description text ===
  desc: { color: '#444', marginBottom: 6 },

  // === Creator text (unused here, but kept parallel to other screens) ===
  creator: { fontStyle: 'italic', color: '#555', marginBottom: 4 },

  // === Date/time display text ===
  eventTimeDisplay: {
    fontSize: 14,
    color: '#444',
    marginBottom: 6,
    fontStyle: 'italic',
  },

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

  // === Attendees count text ===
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
    marginRight: 6,
  },

  // === Edit button override ===
  editBtn: { backgroundColor: '#2196F3' },

  // === Delete button override ===
  deleteBtn: { backgroundColor: '#D32F2F' },

  // === Button text ===
  btnText: { color: 'white', fontWeight: 'bold' },

  // === Centered full-screen container (login required state) ===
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
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },

  // === Single attendee row text ===
  attendeeItem: { 
    fontSize: 14, 
    paddingVertical: 6, 
    color: '#333' 
  },

  // === "No attendees" message ===
  noAttendees: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    paddingVertical: 20,
  },

  // === Field label text ===
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 10,
    color: '#333',
  },

  // === Text input field ===
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },

  // === Modal action button ===
  closeBtn: {
    backgroundColor: '#1976D2',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 6,
    marginTop: 15,
    alignItems: 'center',
  },

  // === Modal action button text ===
  closeBtnText: {
    color: 'white',
    fontWeight: 'bold',
  },
});