/* Displays a list of all the events the users have created on the map */
import React, { useState } from 'react';
import { View, Text, FlatList, Button, StyleSheet, TouchableOpacity, Modal, Alert, TextInput, ScrollView } from 'react-native';
import { useEvents, getEventStatus } from '../../context/EventContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'expo-router';

// Deconstruct event state - get list of all events, ability to
// select an event globally, and ability to join/leave/delete events
export default function EventsScreen() {
  const { events, selectEvent, joinEvent, leaveEvent, deleteEvent, updateEvent } = useEvents();
  const { user } = useAuth();
  const router = useRouter();
  const [selectedEventForAttendees, setSelectedEventForAttendees] = useState<any>(null);
  const [editingEvent, setEditingEvent] = useState<any>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');

  // View event on map - save event as "selected", navigate to map,
  // map screen zooms to selected pin
  const handleViewOnMap = (event: any) => {
    selectEvent(event);
    router.push('/(tabs)/map');
  };

  // Join event - uses current logged-in user
  const handleJoinEvent = async (event: any) => {
    if (!user?._id) {
      Alert.alert('Error', 'You must be logged in to join an event');
      return;
    }

    if (event.attendees?.some((a: { _id: string }) => a._id === user._id)) {
      Alert.alert("Already Joined", "You have already joined this event");
      return;
    }

    try {
      await joinEvent(event._id, user._id)
      Alert.alert('Success', 'You have joined the event');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to join event');
    }
  };

  // Leave event - remove user from attendees
  const handleLeaveEvent = async (event: any) => {
    if (!user?._id) {
      Alert.alert('Error', 'You must be logged in to leave an event');
      return;
    }
    if (!event.attendees?.some((a: { _id: string }) => a._id === user._id)) {
      Alert.alert("Not Joined", "You are not attending this event");
      return;
    }
    Alert.alert(
      'Leave Event',
      'Are you sure you want to leave this event?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          onPress: async () => {
            try {
              await leaveEvent(event._id, user._id)
              Alert.alert('Success', 'You have left the event');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to leave event');
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  // Edit event - only allowed for creator
  const handleEditEvent = (event: any) => {
    setEditingEvent(event);
    setEditTitle(event.title);
    setEditDescription(event.description);
    setEditDate(event.date || '');
    setEditTime(event.time || '');
  };

  const handleSaveEdit = async () => {
    if (!editingEvent || !user?.username) return;
    
    if (!editTitle.trim()) {
      Alert.alert('Error', 'Title is required');
      return;
    }

    try {
      await updateEvent(editingEvent._id, {
        title: editTitle,
        description: editDescription,
        date: editDate,
        time: editTime,
      }, user.username);
      
      setEditingEvent(null);
      Alert.alert('Success', 'Event updated successfully');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update event');
    }
  };

  // Delete event - only allowed for creator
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
        { text: 'Cancel', onPress: () => {}, style: 'cancel' },
        {
          text: 'Delete',
          onPress: async () => {
            try {
              await deleteEvent(event._id, user.username, user._id);
              Alert.alert('Success', 'Event deleted successfully');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to delete event');
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  // UI Rendering
  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          onPress={() => router.push('/(tabs)/map')}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          style={styles.closeTouchable}
        >
          <Text style={styles.closeText}>close</Text>
        </TouchableOpacity>
      </View>
      
      <Text style={styles.header}>Campus Events</Text>

      {events.length === 0 ? (
        <Text style={styles.empty}>No events yet. Long-press on the map to create one.</Text>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item._id?.toString() || Math.random().toString()}
          renderItem={({ item }) => (
            <View style={[
              styles.card,
              getEventStatus(item) === 'ongoing' && styles.ongoingCard
            ]}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>{item.title}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {getEventStatus(item) === 'ongoing' && (
                    <View style={styles.ongoingBadge}>
                      <Text style={styles.ongoingBadgeText}>🔴 LIVE</Text>
                    </View>
                  )}
                  <View
                    style={[styles.colorSwatch, { backgroundColor: item.pinColor || '#ff6347' }]}
                  />
                </View>
              </View>
              {item.date && item.time ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Text style={styles.eventTimeDisplay}>
                    📅 {item.date} at {item.time}
                  </Text>
                  {getEventStatus(item) === 'ongoing' && (
                    <Text style={styles.ongoingText}>• Ongoing Now</Text>
                  )}
                </View>
              ) : (
                <Text style={[styles.eventTimeDisplay, { color: '#999', fontStyle: 'italic' }]}>
                  No date/time set
                </Text>
              )}
              {item.creator ? (
                <Text style={styles.creator}>By: {item.creator}</Text>
              ) : null}
              <Text style={styles.desc}>{item.description}</Text>

              {item.categories?.length ? (
                <View style={styles.tagsRow}>
                  {item.categories.map((cat: string, index: number) => (
                    <View key={`${item._id}-${cat}-${index}`} style={styles.tag}>
                      <Text style={styles.tagText}>{cat}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {item.attendees?.length ? (
                <>
                  <TouchableOpacity onPress={() => setSelectedEventForAttendees(item)}>
                    <Text style={styles.attendees}>Attendees: {item.attendees.length} (tap to see)</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={styles.attendees}>No attendees yet</Text>
              )}

              <View style={styles.buttonRow}>
                <TouchableOpacity style={styles.btn} onPress={() => handleViewOnMap(item)}>
                  <Text style={styles.btnText}>View on Map</Text>
                </TouchableOpacity>
                {user?.username === item.creator ? (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity style={[styles.btn, styles.editBtn]} onPress={() => handleEditEvent(item)}>
                      <Text style={styles.btnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.btn, styles.deleteBtn]} onPress={() => handleDeleteEvent(item)}>
                      <Text style={styles.btnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                ) : item.attendees?.some(a => a._id === user?._id) ? (
                  <TouchableOpacity
                    style={[styles.btn, styles.leaveBtn]}
                    onPress={() => handleLeaveEvent(item)}
                  >
                    <Text style={styles.btnText}>Leave</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.btn, styles.joinBtn]}
                    onPress={() => handleJoinEvent(item)}
                  >
                    <Text style={styles.btnText}>Join</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        />
      )}

      {/* Edit Event Modal */}
      <Modal
        visible={editingEvent !== null}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setEditingEvent(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>Edit Event</Text>
            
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

      {/* Attendees Modal */}
      <Modal
        visible={selectedEventForAttendees !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedEventForAttendees(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>

            <Text style={styles.modalTitle}>
              {selectedEventForAttendees?.title} - Attendees
            </Text>

            {selectedEventForAttendees?.attendees?.length ? (
              <FlatList
                data={selectedEventForAttendees.attendees}
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedEventForAttendees(null);
                      console.log("EVENT ITEM:", item); // TEMP
                      console.log("ATTENDEES FOR EVENT", item.title, item.attendees); // TEMP
                      router.push(`/(profile)/${item._id}`);
                      console.log("NAVIGATING TO PROFILE:", `/profile/${item._id}`); // TEMP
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

const styles = StyleSheet.create({
  container: { flex: 1, padding: 15, marginTop: 50 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 3,
  },
  closeTouchable: {
    padding: 6,
    borderRadius: 18,
  },
  closeText: {
    color: '#454545ff',
    fontSize: 16,
    fontWeight: '500',
    padding: 8,
  },
  header: { fontSize: 20, fontWeight: 'bold', marginTop: -36, marginBottom: 10 },
  empty: { color: '#666' },
  card: {
    backgroundColor: 'white',
    padding: 12,
    marginBottom: 10,
    borderRadius: 8,
    elevation: 2,
  },
  ongoingCard: {
    backgroundColor: '#E8F5E9',
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  ongoingBadge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ongoingBadgeText: {
    color: 'white',
    fontSize: 11,
    fontWeight: 'bold',
  },
  ongoingText: {
    color: '#4CAF50',
    fontSize: 13,
    fontWeight: '600',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  colorSwatch: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#ccc',
  },
  title: { fontSize: 16, fontWeight: 'bold' },
  desc: { marginBottom: 8, color: '#333' },
  creator: { fontStyle: 'italic', color: '#555', marginBottom: 4 },
  eventTime: { color: '#333', marginBottom: 6, fontWeight: '600' },
  eventTimeDisplay: {
    fontSize: 14,
    color: '#444',
    marginBottom: 6,
    fontStyle: 'italic',
  },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 4 },
  tag: {
    backgroundColor: '#e0e0e0',
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginRight: 6,
    marginBottom: 4,
  },
  tagText: { fontSize: 12, color: '#333' },
  attendees: { color: '#444', marginBottom: 6 },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  btn: {
    backgroundColor: '#1976D2',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginRight: 6,
  },
  joinBtn: { backgroundColor: '#4CAF50' },
  leaveBtn: { backgroundColor: '#FF9800' },
  editBtn: { backgroundColor: '#2196F3' },
  deleteBtn: { backgroundColor: '#D32F2F' },
  btnText: { color: 'white', fontWeight: 'bold' },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 10,
    color: '#333',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    width: '80%',
    maxHeight: '70%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  attendeeItem: {
    fontSize: 14,
    paddingVertical: 6,
    color: '#333',
  },
  noAttendees: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    paddingVertical: 20,
  },
  closeBtn: {
    backgroundColor: '#1976D2',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 6,
    marginTop: 15,
    alignItems: 'center',
  },
  closeBtnText: {
    color: 'white',
    fontWeight: 'bold',
  },
});
