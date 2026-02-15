/* 
  Main map screen showing meetups as pins.
  Handles searching, filtering, creating events, and interacting with markers,
  while also providing a sidebar menu and location controls.
*/

import React, { useRef, useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Modal,
  TextInput,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Animated,
  Dimensions,
  Pressable,
  PanResponder,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import MapView, { Marker, Callout, LongPressEvent, Region } from 'react-native-maps';
import { useNavigation, NavigationProp } from '@react-navigation/native'; // Enables navigation to another screen (menu side bar)
import { useEvents, getEventStatus } from '../../context/EventContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import DateTimePicker from '@react-native-community/datetimepicker';

// Constants
const { width } = Dimensions.get('window'); // Gets screen width
const MENU_WIDTH = width * 0.6; // Menu sidebar width (60% of screen)

const EVENT_CATEGORIES = ['Sports', 'Study', 'Club', 'Social', 'Volunteer', 'Other'];
const COLOR_OPTIONS = ['#FF3B30', '#007AFF', '#34C759', '#FFCC00', '#AF52DE', '#655b6bff', '#ff9500', '#5ac8fa'];

// Define all possible screens for TypeScript navigation
type RootStackParamList = {
  events: undefined;
  profile: undefined;
  settings: undefined;
  login: undefined;
};

// Haversine distance in miles between two lat/lng points
function getDistanceMiles(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = R * c;
  return distanceKm * 0.621371; // km -> miles
}


// ======================
// Map Screen State
// ======================

export default function MapScreen() {
  const router = useRouter(); 
  const { events, addEvent, selectedEvent, deleteEvent, joinEvent, leaveEvent } = useEvents();
  const { user } = useAuth();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>(); // Hook to navigate between screens
  const mapRef = useRef<MapView>(null);

  // ======================
  // Menu Sidebar State
  // ======================
  const [menuOpen, setMenuOpen] = useState(false); // Tracks if menu sidebar is open or closed
  const slideAnim = useRef(new Animated.Value(-MENU_WIDTH)).current; // Starts menu sidebar off-screen (hidden)

  // ======================
  // Search Bar State
  // ======================
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggested, setSuggested] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // ======================
  // Filtering State
  // ======================
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedDistance, setSelectedDistance] = useState<number | null>(null);
  const [selectedAttendees, setSelectedAttendees] = useState<number | null>(null);
  const filterAnim = useRef(new Animated.Value(0)).current;
  const dropdownOpacity = useRef(new Animated.Value(0)).current;
  const [distanceMenuOpen, setDistanceMenuOpen] = useState(false);
  const [attendeeMenuOpen, setAttendeeMenuOpen] = useState(false);

  const distanceOptions = [
    { label: "Distance", value: 0 },
    { label: "1 mile", value: 1 },
    { label: "5 miles", value: 5 },
    { label: "10 miles", value: 10 }
  ];
  const attendeeOptions = [
    { label: "Attendees", value: 0 },
    { label: "5+", value: 5 },
    { label: "20+", value: 20 },
    { label: "50+", value: 50 }
  ];

  // ======================
  // Event Modal States
  // ======================
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pinColor, setPinColor] = useState(COLOR_OPTIONS[0]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [headerImage, setHeaderImage] = useState<string | null>(null);
  const [eventImages, setEventImages] = useState<string[]>([]);
  const [eventDateObj, setEventDateObj] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedEventForAction, setSelectedEventForAction] = useState<any>(null);

  // ======================
  // Location State
  // ======================
  const [location, setLocation] = useState<any>(null);
  
  const UCSC_REGION = {
    latitude: 36.9905,
    longitude: -122.0584,
    latitudeDelta: 0.01,
    longitudeDelta: 0.0238,
  };

  // ======================
  // Map Functions
  // ======================

  // Clamp map zoom so users can't zoom too far in or out around the UCSC region
  const handleRegionChange = (region: Region) => {
    const minZoom = 0.01;
    const maxZoom = 0.0238;
    let latitudeDelta = region.latitudeDelta;
    let longitudeDelta = region.longitudeDelta;
    if (latitudeDelta < minZoom) latitudeDelta = minZoom;
    if (latitudeDelta > maxZoom) latitudeDelta = maxZoom;
    if (longitudeDelta < minZoom) longitudeDelta = minZoom;
    if (longitudeDelta > maxZoom) longitudeDelta = maxZoom;
  };

  // When user long-presses on map, store the coordinates and open the "Create 
  const handleLongPress = (event: LongPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setPendingCoords({ latitude, longitude });
    setModalVisible(true);
  };

  // Toggle a category chip on/off in the event creation modal
  const handleToggleCategory = (category: string) => {
    setSelectedCategories(prev =>
      prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]
    );
  };

  // Join an event directly from a map callout (with guard rails and error handling)
  const handleJoinFromMap = async (event: any) => {
    // Must be logged in
    if (!user?._id) {
      Alert.alert('Error', 'You must be logged in to join an event');
      return;
    }

    // Prevent duplicate join if already attending
    if (event.attendees?.some((a: { _id: string }) => a._id === user._id)) {
      Alert.alert('Already Joined', 'You have already joined this event');
      return;
    }

    try {
      // Call context to update backend + local state
      await joinEvent(event._id, user._id);
      Alert.alert('Success', 'You have joined the event');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to join event');
    }
  };

  // Leave an event from a map callout, with a confirmation dialog
  const handleLeaveFromMap = async (event: any) => {
    // Must be logged in
    if (!user?._id) {
      Alert.alert('Error', 'You must be logged in to leave an event');
      return;
    }

    // Only allow leave if currently attending
    if (!event.attendees?.some((a: { _id: string }) => a._id === user._id)) {
      Alert.alert('Not Joined', 'You are not attending this event');
      return;
    }

    Alert.alert(
      'Leave Event',
      'Are you sure you want to leave this event?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveEvent(event._id, user._id);
              Alert.alert('Success', 'You have left the event');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to leave event');
            }
          },
        },
      ]
    );
  };

  // Delete an event from a map callout (creator-only, with confirmation)
  const handleDeleteFromMap = async (event: any) => {
    // Must be logged in and have a username
    if (!user?.username) {
      Alert.alert('Error', 'You must be logged in to delete an event');
      return;
    }

    // Only the original creator can delete
    if (event.creator !== user.username) {
      Alert.alert('Permission Denied', 'Only the event creator can delete this event');
      return;
    }

    Alert.alert(
      'Delete Event',
      `Are you sure you want to delete "${event.title}"?`,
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

  // Open image picker for a single header image at the top of the event card
  const pickHeaderImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [3, 2], // enforce wide aspect ratio for hero image
      quality: 0.8,
    });

    // If user selected an image, store the URI in state
    if (!result.canceled) setHeaderImage(result.assets[0].uri);
  };

  // Open image picker for gallery-style event images (multiple allowed)
  const pickEventImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    // Append new image URI onto existing eventImages array
    if (!result.canceled) setEventImages(prev => [...prev, result.assets[0].uri]);
  };

  // Validate and save a new event created from the map modal
  const handleSaveEvent = async () => {
    // Require login so events are always tied to a user
    if (!user?.username) {
      Alert.alert('Login Required', 'You must be logged in to create an event.');
      return;
    }

    // Require both location and non-empty title
    if (!pendingCoords || !title.trim()) {
      Alert.alert('Missing Info', 'Please add a title and select a location.');
      return;
    }

    // Require valid date/time selection
    if (!eventDateObj) {
      Alert.alert('Missing Date/Time', 'Please select both a date and time for your event.');
      return;
    }

    if (isNaN(eventDateObj.getTime())) {
      Alert.alert('Invalid date/time', 'Please select a valid date and time.');
      return;
    }

    // Build date string as YYYY-MM-DD using local timezone
    const year = eventDateObj.getFullYear();
    const month = String(eventDateObj.getMonth() + 1).padStart(2, '0');
    const day = String(eventDateObj.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    // Build time string as HH:MM (24h) using local time
    const hours = String(eventDateObj.getHours()).padStart(2, '0');
    const minutes = String(eventDateObj.getMinutes()).padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;

    // Dev-only logs to verify what is being sent to backend
    console.log('=== EVENT CREATION DEBUG ===');
    console.log('eventDateObj:', eventDateObj);
    console.log('Formatted date:', dateStr);
    console.log('Formatted time:', timeStr);

    // Final event payload sent to context/backend
    const newEvent = {
      title,
      description,
      creator: user.username, // Automatically set to logged-in user
      creatorId: user._id,
      pinColor,
      categories: selectedCategories,
      headerImage: headerImage || undefined,
      eventImages,
      attendees: [],
      latitude: pendingCoords.latitude,
      longitude: pendingCoords.longitude,
      date: dateStr,
      time: timeStr,
    };

    console.log('Final event object:', JSON.stringify(newEvent, null, 2));

    try {
      // Delegate API + state update to events context
      await addEvent(newEvent);

      // Close modal & fully reset event creation form state
      setModalVisible(false);
      setTitle('');
      setDescription('');
      setSelectedCategories([]);
      setHeaderImage(null);
      setEventImages([]);
      setEventDateObj(null);
      setPendingCoords(null);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to save event. See console for details.');
    }
  };

  // When a different event is selected elsewhere (e.g., from list screens),
  // smoothly pan/zoom the map camera to that marker
  useEffect(() => {
    if (selectedEvent && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: selectedEvent.latitude,
          longitude: selectedEvent.longitude,
          latitudeDelta: 0.004,
          longitudeDelta: 0.004,
        },
        800 // animation duration (ms)
      );
    }
  }, [selectedEvent]);

  // On mount, ask for location permission and fetch user's current coordinates
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.log('Permission to access location denied');
        return;
      }

      // Once granted, get current GPS position and store in state for filters / recentering
      const current = await Location.getCurrentPositionAsync({});
      setLocation(current.coords);
    })();
  }, []);

  // ======================
  // Menu Sidebar Functions
  // ======================

  // Open the animated sidebar menu (slide in from the left)
  const openMenu = () => {
    setMenuOpen(true); // mark as open so overlay + gestures are enabled
    Animated.timing(slideAnim, {
      toValue: 0, // Move sidebar from -MENU_WIDTH to fully visible
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  // Close the animated sidebar menu (slide back off-screen)
  const closeMenu = () => {
    Animated.timing(slideAnim, {
      toValue: -MENU_WIDTH, // Translate sidebar back to hidden position
      duration: 300,
      useNativeDriver: true,
    }).start(() => setMenuOpen(false)); // Only flag as closed after animation completes
  };

  // PanResponder to allow swipe-left gesture to close the sidebar
  const panResponder = useRef(
    PanResponder.create({
      // Don't start gesture on simple taps
      onStartShouldSetPanResponder: () => false,
      // Start gesture when horizontal drag distance is significant
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20,
      // While swiping, update translateX to follow finger (only leftwards)
      onPanResponderMove: (_, g) => {
        if (g.dx < 0) slideAnim.setValue(g.dx);
      },
      // Decide final state on release: close if swiped far enough
      onPanResponderRelease: (_, g) => {
        if (g.dx < -50) closeMenu(); // strong left swipe closes menu
        else openMenu();            // otherwise snap back open
      },
    })
  ).current;

  // ======================
  // Search Bar Functions
  // ======================

  // Given an input string, return events whose titles contain it (case-insensitive)
  const getMatches = (input: string) => {
    if (!input.trim()) return [];
    const needle = input.toLowerCase();
    return (events || []).filter(ev => ev.title?.toLowerCase().includes(needle));
  };

  // When user types in the search bar, update text and suggestion list
  const handleSearchChange = (text: string) => {
    setSearch(text);
    const found = getMatches(text);
    setSuggested(found.length ? found : []);
    // Only show dropdown when there is input and more than one match
    setShowSuggestions(text.length > 0 && found.length > 1);
  };

  // When user submits search or taps a suggestion, focus that event on the map
  const handleSelectEvent = (ev: any) => {
    // Clear search UI state
    setSearch('');
    setSuggested([]);
    setShowSuggestions(false);
    setSearchFocused(false);

    // Pan/zoom to selected event marker
    if (mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: ev.latitude,
          longitude: ev.longitude,
          latitudeDelta: 0.004,
          longitudeDelta: 0.004,
        },
        700
      );
    }

    // After camera animation, try to open the marker's callout bubble
    setTimeout(() => {
      const ref =
        markerRefs.current[ev._id || ev._id || (events || []).indexOf(ev)];
      if (ref && ref.showCallout) ref.showCallout();
    }, 750);
  };

  // Map of event IDs to Marker refs so callouts can be opened
  const markerRefs = useRef<{ [key: string]: any }>({});

  // ======================
  // Filtering Functions
  // ======================

  // Animate the filter pill open/closed and fade dropdowns in/out
  const toggleFilter = () => {
    if (!filterOpen) {
      // Opening sequence
      setFilterOpen(true);
      dropdownOpacity.setValue(0);
      Animated.timing(filterAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: false, // animating width
      }).start(() => {
        Animated.timing(dropdownOpacity, {
          toValue: 1,
          duration: 120,
          useNativeDriver: true,
        }).start();
      });
    } else {
      // Closing sequence
      Animated.timing(dropdownOpacity, {
        toValue: 0,
        duration: 120,
        useNativeDriver: true,
      }).start(() => {
        Animated.timing(filterAnim, {
          toValue: 0,
          duration: 140,
          useNativeDriver: false,
        }).start(() => setFilterOpen(false));
      });
    }
  };

  // Events that pass the currently selected distance/attendee filters
  const filteredEvents = (events || []).filter(ev => {
    // Distance filter: skip events beyond selected radius
    if (selectedDistance && location) {
      const distMiles = getDistanceMiles(
        location.latitude,
        location.longitude,
        ev.latitude,
        ev.longitude
      );
      if (distMiles > selectedDistance) return false;
    }

    // Attendee count filter: require at least N attendees
    if (selectedAttendees) {
      const count = Array.isArray(ev.attendees) ? ev.attendees.length : 0;
      if (count < selectedAttendees) return false;
    }

    // If it passes all filters, keep the event
    return true;
  });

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

  return (
    <View style={styles.container}>
      {/* === Top Bar: Hamburger Menu + Search === */}
      <View style={styles.topBarRow}>
        {/* Left: Hamburger menu that opens the sidebar */}
        <TouchableOpacity style={styles.menuButtonInline} onPress={openMenu}>
          <View style={styles.bar} />
          <View style={styles.bar} />
          <View style={styles.bar} />
        </TouchableOpacity>

        {/* Right: Search bar with live suggestions over the map */}
        <View style={styles.searchBarInlineContainer}>
          <TextInput
            style={styles.searchBarInline}
            placeholder="Search here"
            placeholderTextColor="#aaa"
            value={search}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            underlineColorAndroid="transparent"
            onChangeText={handleSearchChange}               // update search + suggestions
            onFocus={() => setSearchFocused(true)}          // track focus to control dropdown
            onBlur={() => setTimeout(() => setSearchFocused(false), 120)}
            returnKeyType="search"
            onSubmitEditing={() => {
              // If exactly one result, jump straight to it
              if (suggested.length === 1) handleSelectEvent(suggested[0]);
              // If multiple, force open dropdown so user can choose
              if (suggested.length > 1) setShowSuggestions(true);
            }}
            accessible
          />

          {/* Suggestions dropdown under search bar */}
          {showSuggestions && suggested.length > 1 && searchFocused && (
            <View style={styles.suggestionDropdown}>
              <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 200 }}>
                {suggested.map(ev => (
                  <TouchableOpacity
                    key={ev._id || ev.title + String(ev.latitude) + String(ev.longitude)}
                    style={styles.suggestionItem}
                    onPress={() => handleSelectEvent(ev)}   // center on that event + open callout
                  >
                    <Text numberOfLines={1} style={styles.suggestionTitle}>
                      {ev.title || '[No title]'}
                    </Text>
                    <Text numberOfLines={1} style={styles.suggestionDesc}>
                      {ev.description || ''}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </View>

      {/* === Floating Filter Bar (Distance + Attendees) === */}
      <View
        style={{
          top: 105,
          left: 65,
          zIndex: 16,
        }}
      >
        <Animated.View
          style={[
            styles.filterButtonRow,
            {
              // Animate capsule width when filters open/close
              width: filterAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [80, 245],
              }),
            },
          ]}
        >
          {/* Filter icon button that toggles the filter bar open/closed */}
          <TouchableOpacity
            style={styles.filterButton}
            onPress={toggleFilter}
            activeOpacity={0.85}
          >
            <Image
              source={require('../../assets/images/filter.png')}
              style={styles.filterIcon}
              resizeMode="contain"
            />
            {/* When closed, show "Filters" label; when open, dropdowns take space */}
            {!filterOpen && <Text style={styles.filterText}>Filters</Text>}
          </TouchableOpacity>

          {/* Animated row containing distance + attendees dropdowns */}
          {filterOpen && (
            <Animated.View
              style={[
                styles.filterDropdowns,
                { opacity: dropdownOpacity }, // fade in/out content
              ]}
            >
              {/* Distance Dropdown (1, 5, 10 miles) */}
              <View style={styles.drop}>
                <TouchableOpacity
                  onPress={() => {
                    setDistanceMenuOpen(prev => !prev);
                    setAttendeeMenuOpen(false); // ensure only one dropdown is open
                  }}
                >
                  <Text style={styles.dropText}>
                    {selectedDistance
                      ? distanceOptions.find(d => d.value === selectedDistance)?.label
                      : 'Distance ▾'}
                  </Text>
                </TouchableOpacity>

                {/* Distance options menu */}
                {distanceMenuOpen && (
                  <View style={styles.selectMenu}>
                    {distanceOptions.map(opt => (
                      <TouchableOpacity
                        key={opt.value}
                        onPress={() => {
                          setSelectedDistance(opt.value); // apply distance filter
                          setDistanceMenuOpen(false);
                        }}
                      >
                        <Text style={styles.selectItem}>{opt.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Attendees Dropdown (0+, 5+, 20+, 50+) */}
              <View style={styles.drop}>
                <TouchableOpacity
                  onPress={() => {
                    setAttendeeMenuOpen(prev => !prev);
                    setDistanceMenuOpen(false);
                  }}
                >
                  <Text style={styles.dropText}>
                    {selectedAttendees
                      ? attendeeOptions.find(a => a.value === selectedAttendees)?.label
                      : 'Attendees ▾'}
                  </Text>
                </TouchableOpacity>

                {/* Attendee count options menu */}
                {attendeeMenuOpen && (
                  <View style={styles.selectMenu}>
                    {attendeeOptions.map(opt => (
                      <TouchableOpacity
                        key={opt.value}
                        onPress={() => {
                          setSelectedAttendees(opt.value); // apply attendee filter
                          setAttendeeMenuOpen(false);
                        }}
                      >
                        <Text style={styles.selectItem}>{opt.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            </Animated.View>
          )}
        </Animated.View>
      </View>

      {/* === "Center Map on Me" Floating Button === */}
      <TouchableOpacity
        style={styles.myLocationButton}
        onPress={() => {
          if (location && mapRef.current) {
            // Smoothly animate camera to user's current GPS location
            mapRef.current.animateToRegion(
              {
                latitude: location.latitude,
                longitude: location.longitude,
                latitudeDelta: 0.004,
                longitudeDelta: 0.004,
              },
              500
            );
          }
        }}
      >
        <Text style={styles.myLocationText}>📍</Text>
      </TouchableOpacity>

      {/* === Main Map + Event Markers === */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        initialRegion={UCSC_REGION}          // default campus region
        showsUserLocation={true}
        followsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        onRegionChangeComplete={handleRegionChange} // clamp zoom
        onLongPress={handleLongPress}               // open create-event modal
      >
        {filteredEvents.map((ev, idx) => {
          const isCreator = ev.creator === user?.username;
          const isAttending = ev.attendees?.some((a: any) => a._id === user?._id);
          const buttonText = isCreator ? 'Delete' : isAttending ? 'Leave' : 'Join';
          const buttonColor = isCreator ? '#FF3B30' : isAttending ? '#FF9500' : '#4CAF50';
          
          return (
            <Marker
              key={ev._id || `${ev.latitude}-${ev.longitude}`}
              coordinate={{ latitude: ev.latitude, longitude: ev.longitude }}
              pinColor={ev.pinColor || '#FF3B30'}
              ref={ref => { if (ref) markerRefs.current[ev._id || idx] = ref; }}
              onCalloutPress={() => setSelectedEventForAction(ev)}
            >
              <Callout tooltip>
                <View style={{ backgroundColor: 'white', padding: 15, borderRadius: 8, width: 240, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 3.84, elevation: 5 }}>
                  {/* Header Image */}
                  {ev.headerImage && (
                    <Image 
                      source={{ uri: ev.headerImage }} 
                      style={{ width: '100%', height: 120, borderRadius: 6, marginBottom: 8 }}
                      resizeMode="cover"
                    />
                  )}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontWeight: 'bold', fontSize: 16, flex: 1 }}>{ev.title}</Text>
                    {getEventStatus(ev) === 'ongoing' && (
                      <View style={{ backgroundColor: '#4CAF50', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8 }}>
                        <Text style={{ color: 'white', fontSize: 10, fontWeight: 'bold' }}>🔴 LIVE</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ marginTop: 4 }}>{ev.description}</Text>
                  
                  {/* Event Images Gallery */}
                  {ev.eventImages && ev.eventImages.length > 0 && (
                    <ScrollView horizontal style={{ marginTop: 8 }} showsHorizontalScrollIndicator={false}>
                      {ev.eventImages.map((uri: string, i: number) => (
                        <Image 
                          key={i} 
                          source={{ uri }} 
                          style={{ width: 80, height: 80, borderRadius: 4, marginRight: 6 }}
                          resizeMode="cover"
                        />
                      ))}
                    </ScrollView>
                  )}
                  {ev.creator ? <Text style={{ fontStyle: 'italic', marginTop: 4 }}>By {ev.creator}</Text> : null}
                  {ev.date && ev.time ? (
                    <View>
                      <Text style={{ marginTop: 6, color: '#444', fontWeight: '600' }}>
                        📅 {ev.date} at  at {formatTime12h(ev.time)}
                      </Text>
                      {getEventStatus(ev) === 'ongoing' && (
                        <Text style={{ color: '#4CAF50', fontSize: 13, fontWeight: '600', marginTop: 4 }}>
                          • Ongoing Now
                        </Text>
                      )}
                    </View>
                  ) : (
                    <Text style={{ marginTop: 6, color: '#999', fontStyle: 'italic' }}>
                      No date/time set
                    </Text>
                  )}
                  <View style={{ marginTop: 10, backgroundColor: buttonColor, paddingVertical: 8, borderRadius: 6, alignItems: 'center' }}>
                    <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>{buttonText}</Text>
                  </View>
                </View>
              </Callout>
            </Marker>
          );
        })}
      </MapView>

      {/* === Dim Overlay Behind Open Sidebar === */}
      {menuOpen && (
        <Pressable
          style={styles.overlay} // full-screen dark overlay
          onPress={closeMenu}    // tap anywhere outside to close menu
        />
      )}

      {/* === Slide-in Sidebar Menu Panel === */}
      <Animated.View
        style={[
          styles.sidebar,
          { transform: [{ translateX: slideAnim }] }, // tie to Animated.Value
        ]}
        {...panResponder.panHandlers} // enable swipe-to-close behavior
      >
        {/* Sidebar header row (title + explicit close button) */}
        <View style={styles.sidebarHeader}>
          <Text style={styles.sidebarTitle}>Menu</Text>
          <TouchableOpacity onPress={closeMenu}>
            <Text style={styles.closeBtn}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Navigation items into other stacks/tabs */}
        <View style={styles.menuItems}>
          <TouchableOpacity
            onPress={() => {
              closeMenu();
              router.push('../(events)/createdevents');
            }}
          >
            <Text style={styles.menuItem}>My Meetups</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              closeMenu();
              router.push('../(events)/attendingevents');
            }}
          >
            <Text style={styles.menuItem}>Joined Meetups</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              closeMenu();
              router.push('../viewProfile');
            }}
          >
            <Text style={styles.menuItem}>View Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              closeMenu();
              navigation.navigate('settings');
            }}
          >
            <Text style={styles.menuItem}>Settings</Text>
          </TouchableOpacity>
        </View>

        {/* Static footer link */}
        <Text style={styles.terms}>Terms & Agreement</Text>
      </Animated.View>

      {/* Event Action Confirmation Modal */}
      <Modal
        visible={selectedEventForAction !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedEventForAction(null)}
      >
        <Pressable 
          style={styles.modalContainer}
          onPress={() => setSelectedEventForAction(null)}
        >
          <Pressable 
            style={[styles.modalContent, { maxHeight: '50%' }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.modalTitle}>
              {selectedEventForAction?.creator === user?.username ? '🗑️ Delete Event?' : 
               selectedEventForAction?.attendees?.some((a: any) => a._id === user?._id) ? '👋 Leave Event?' : 
               '✅ Join Event?'}
            </Text>
            
            {selectedEventForAction && (
              <>
                <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 5 }}>{selectedEventForAction.title}</Text>
                <Text style={{ fontSize: 14, color: '#666', marginBottom: 5 }}>By: {selectedEventForAction.creator}</Text>
                {selectedEventForAction.date && selectedEventForAction.time && (
                  <Text style={{ fontSize: 14, color: '#666', marginBottom: 20 }}>
                    📅 {selectedEventForAction.date} at {selectedEventForAction.time}
                  </Text>
                )}

                <View style={styles.buttonRow}>
                  {/* Show appropriate action button based on user status */}
                  {selectedEventForAction.creator === user?.username ? (
                    <TouchableOpacity
                      style={[styles.btn, { backgroundColor: '#FF3B30' }]}
                      onPress={() => {
                        setSelectedEventForAction(null);
                        handleDeleteFromMap(selectedEventForAction);
                      }}
                    >
                      <Text style={styles.btnText}>Delete</Text>
                    </TouchableOpacity>
                  ) : selectedEventForAction.attendees?.some((a: any) => a._id === user?._id) ? (
                    <TouchableOpacity
                      style={[styles.btn, { backgroundColor: '#FF9500' }]}
                      onPress={() => {
                        setSelectedEventForAction(null);
                        handleLeaveFromMap(selectedEventForAction);
                      }}
                    >
                      <Text style={styles.btnText}>Leave</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={[styles.btn, { backgroundColor: '#4CAF50' }]}
                      onPress={() => {
                        setSelectedEventForAction(null);
                        handleJoinFromMap(selectedEventForAction);
                      }}
                    >
                      <Text style={styles.btnText}>Join</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.btn, { backgroundColor: '#8E8E93' }]}
                    onPress={() => setSelectedEventForAction(null)}
                  >
                    <Text style={styles.btnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* === Create Event Modal === */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <ScrollView>
              {/* Modal title */}
              <Text style={styles.modalTitle}>Create Event</Text>

              {/* Header Image picker / preview */}
              <TouchableOpacity onPress={pickHeaderImage}>
                {headerImage ? (
                  <Image source={{ uri: headerImage }} style={styles.headerImage} />
                ) : (
                  <View style={styles.uploadBox}>
                    <Text style={styles.uploadText}>Upload Event Header Image</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Title input */}
              <TextInput
                style={styles.input}
                placeholder="Event title"
                placeholderTextColor="#666"
                value={title}
                onChangeText={setTitle}
              />

              {/* Description input */}
              <TextInput
                style={[styles.input, { height: 60 }]}
                placeholder="Description"
                placeholderTextColor="#666"
                multiline
                value={description}
                onChangeText={setDescription}
              />

              {/* Display logged-in creator info (read-only) */}
              {user?.username && (
                <View
                  style={{
                    backgroundColor: '#f0f0f0',
                    padding: 10,
                    borderRadius: 8,
                    marginBottom: 10,
                  }}
                >
                  <Text style={{ color: '#666', fontSize: 12 }}>Creator</Text>
                  <Text style={{ fontWeight: '600', fontSize: 16, color: '#333' }}>
                    {user.username}
                  </Text>
                </View>
              )}

              {/* Date & Time picker row */}
              <Text style={styles.label}>Event Date & Time</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                {/* Open date picker */}
                <TouchableOpacity
                  style={[styles.input, { justifyContent: 'center' }]}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Text style={{ color: eventDateObj ? '#111' : '#666' }}>
                    {eventDateObj ? eventDateObj.toLocaleDateString() : 'Select date'}
                  </Text>
                </TouchableOpacity>

                {/* Open time picker */}
                <TouchableOpacity
                  style={[styles.input, { justifyContent: 'center' }]}
                  onPress={() => setShowTimePicker(true)}
                >
                  <Text style={{ color: eventDateObj ? '#111' : '#666' }}>
                    {eventDateObj
                      ? eventDateObj.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Select time'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Inline date picker (platform-specific behavior) */}
              {showDatePicker && (
                <View>
                  <DateTimePicker
                    value={eventDateObj || new Date()}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'calendar'}
                    onChange={(e, selected) => {
                      if (Platform.OS === 'android') {
                        // Android: picker closes after selection
                        setShowDatePicker(false);
                        if (selected) {
                          const d = eventDateObj ? new Date(eventDateObj) : new Date();
                          d.setFullYear(
                            selected.getFullYear(),
                            selected.getMonth(),
                            selected.getDate()
                          );
                          setEventDateObj(d);
                        }
                      } else {
                        // iOS: live-updating as user scrolls
                        if (selected) {
                          const d = eventDateObj ? new Date(eventDateObj) : new Date();
                          d.setFullYear(
                            selected.getFullYear(),
                            selected.getMonth(),
                            selected.getDate()
                          );
                          setEventDateObj(d);
                        }
                      }
                    }}
                  />
                  {Platform.OS === 'ios' && (
                    <TouchableOpacity
                      style={styles.doneButton}
                      onPress={() => setShowDatePicker(false)}
                    >
                      <Text style={styles.doneButtonText}>Done</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Inline time picker (platform-specific behavior) */}
              {showTimePicker && (
                <View>
                  <DateTimePicker
                    value={eventDateObj || new Date()}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    is24Hour={true}
                    onChange={(e, selected) => {
                      if (Platform.OS === 'android') {
                        setShowTimePicker(false);
                        if (selected) {
                          const d = eventDateObj ? new Date(eventDateObj) : new Date();
                          d.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
                          setEventDateObj(d);
                        }
                      } else {
                        // iOS: update as user scrolls the wheel
                        if (selected) {
                          const d = eventDateObj ? new Date(eventDateObj) : new Date();
                          d.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
                          setEventDateObj(d);
                        }
                      }
                    }}
                  />
                  {Platform.OS === 'ios' && (
                    <TouchableOpacity
                      style={styles.doneButton}
                      onPress={() => setShowTimePicker(false)}
                    >
                      <Text style={styles.doneButtonText}>Done</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Pin color selection row */}
              <Text style={styles.label}>Pin Color:</Text>
              <View style={styles.colorRow}>
                {COLOR_OPTIONS.map(color => (
                  <TouchableOpacity
                    key={color}
                    style={[
                      styles.colorCircle,
                      { backgroundColor: color },
                      pinColor === color && styles.colorSelected,
                    ]}
                    onPress={() => setPinColor(color)}
                  />
                ))}
              </View>

              {/* Category chips selection */}
              <Text style={styles.label}>Categories:</Text>
              <View style={styles.categoryContainer}>
                {EVENT_CATEGORIES.map(cat => (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => handleToggleCategory(cat)}
                    style={[
                      styles.categoryButton,
                      selectedCategories.includes(cat) && styles.categorySelected,
                    ]}
                  >
                    <Text
                      style={
                        selectedCategories.includes(cat)
                          ? styles.categoryTextSelected
                          : styles.categoryText
                      }
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Extra images upload + thumbnail list */}
              <TouchableOpacity onPress={pickEventImage} style={styles.uploadBox}>
                <Text style={styles.uploadText}>Upload Event Images</Text>
              </TouchableOpacity>
              <ScrollView horizontal>
                {eventImages.map((uri, i) => (
                  <Image key={i} source={{ uri }} style={styles.thumb} />
                ))}
              </ScrollView>

              {/* Save / Cancel buttons at bottom of modal */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: '#007AFF' }]}
                  onPress={handleSaveEvent}
                >
                  <Text style={styles.btnText}>Save Event</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: '#FF3B30' }]}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.btnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  // ======================
  // Root Container / Map
  // ======================

  // === Full-screen root container (MapView sits underneath UI overlays) ===
  container: { flex: 1 },

  // ======================
  // Top Bar: Menu + Search
  // ======================

  // === Top row containing hamburger menu and search bar ===
  topBarRow: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    zIndex: 15,
    height: 55,
  },

  // === Inline hamburger button container ===
  menuButtonInline: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 8,
    marginRight: 10,
    elevation: 2,
  },

  // === Single bar line inside hamburger ===
  bar: {
    width: 25,
    height: 3,
    backgroundColor: '#333',
    marginVertical: 2,
    borderRadius: 2,
  },

  // === Wrapper around search TextInput ===
  searchBarInlineContainer: {
    flex: 1,
    justifyContent: 'center',
  },

  // === Search TextInput styling ===
  searchBarInline: {
    width: '100%',
    backgroundColor: 'white',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 11,
    fontSize: 17,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 10,
    elevation: 2,
  },

  // === Search suggestions dropdown container ===
  suggestionDropdown: {
    position: 'absolute',
    top: 48,
    width: '98%',
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 13,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 10,
    elevation: 4,
    marginTop: 5,
    paddingVertical: 2,
  },

  // === Single suggestion row ===
  suggestionItem: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },

  // === Suggestion title text ===
  suggestionTitle: { fontWeight: 'bold', fontSize: 15, color: '#222' },

  // === Suggestion description text ===
  suggestionDesc: { color: '#777', fontSize: 13 },

  // ======================
  // Filter Bar Styles
  // ======================

  // === Container row for filter button + dropdowns ===
  filterButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 30,
    marginTop: 8,
    height: 28,
    paddingHorizontal: 3,
    overflow: 'visible',
  },

  // === Filter icon + label button ===
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    borderRadius: 18,
    paddingLeft: 6,
    paddingRight: 1,
  },

  // === Filter icon image ===
  filterIcon: {
    width: 20,
    height: 20,
    marginRight: 7,
  },

  // === "Filters" label text ===
  filterText: {
    color: '#606060ff',
    fontWeight: '600',
    fontSize: 12,
  },

  // === Row container for both dropdowns (distance + attendees) ===
  filterDropdowns: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginLeft: 10,
    gap: 8,
  },

  // === Single dropdown pill container ===
  drop: {
    minWidth: 90,
    paddingHorizontal: 10,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    backgroundColor: '#f9f9f9',
    position: 'relative',
  },

  // === Dropdown label text ===
  dropText: {
    color: '#000000ff',
    fontSize: 13,
    fontWeight: '500',
  },

  // === Dropdown options menu ===
  selectMenu: {
    position: 'absolute',
    top: 33,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    zIndex: 50,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
  },

  // === Single dropdown option text ===
  selectItem: {
    paddingVertical: 7,
    paddingHorizontal: 15,
    fontSize: 15,
    color: '#000000ff',
  },

  // ======================
  // Sidebar Menu Styles
  // ======================

  // === Sliding sidebar panel ===
  sidebar: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: MENU_WIDTH,
    height: '100%',
    backgroundColor: '#fff',
    paddingTop: 60,
    paddingHorizontal: 20,
    zIndex: 30,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 2, height: 0 },
    shadowRadius: 6,
  },

  // === Sidebar header row (title + close button) ===
  sidebarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
  },

  // === Sidebar title text ===
  sidebarTitle: { fontSize: 20, fontWeight: 'bold' },

  // === "X" close icon text ===
  closeBtn: { fontSize: 20, color: '#333' },

  // === Vertical menu items list container ===
  menuItems: { gap: 20 },

  // === Single menu item text ===
  menuItem: { fontSize: 18, color: '#333', fontWeight: '500' },

  // === Dim overlay behind open sidebar ===
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 10,
  },

  // === Terms link at bottom of sidebar ===
  terms: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    fontSize: 12,
    color: '#888',
  },

  // ======================
  // Create Event Modal Styles
  // ======================

  // === Full-screen overlay for create-event modal ===
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },

  // === Inner modal content card ===
  modalContent: {
    backgroundColor: 'white',
    margin: 20,
    padding: 20,
    borderRadius: 10,
    maxHeight: '85%',
  },

  // === Modal title text ===
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },

  // === Generic field label text ===
  label: { marginVertical: 6, fontWeight: '600' },

  // === Generic text input field ===
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    color: '#111',
  },

  // === Row of pin color choices ===
  colorRow: { flexDirection: 'row', marginBottom: 10 },

  // === Single color circle for pin selection ===
  colorCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginHorizontal: 6,
    borderWidth: 2,
    borderColor: '#fff',
  },

  // === Selected color highlight border ===
  colorSelected: { borderColor: '#000' },

  // === Category pills container ===
  categoryContainer: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },

  // === Single category pill button ===
  categoryButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    margin: 4,
  },

  // === Selected category pill override ===
  categorySelected: { backgroundColor: '#4CAF50', borderColor: '#4CAF50' },

  // === "Done" button below iOS date/time pickers ===
  doneButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
  },

  // === "Done" button text ===
  doneButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },

  // === Category label text (unselected) ===
  categoryText: { color: '#333' },

  // === Category label text (selected) ===
  categoryTextSelected: { color: 'white', fontWeight: 'bold' },

  // === Upload box for header/extra images ===
  uploadBox: {
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginBottom: 10,
  },

  // === Upload box label text ===
  uploadText: { color: '#666', fontWeight: '500' },

  // === Large header image preview ===
  headerImage: { width: '100%', height: 150, borderRadius: 8, marginBottom: 10 },

  // === Small thumbnail images row items ===
  thumb: { width: 70, height: 70, borderRadius: 6, marginHorizontal: 4 },

  // === Row for Save / Cancel buttons ===
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },

  // === Base modal button style ===
  btn: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 5,
  },

  // === Modal button text ===
  btnText: { color: 'white', fontWeight: 'bold' },

  // ======================
  // My Location Button
  // ======================

  // === Floating "center map on me" button ===
  myLocationButton: {
    position: 'absolute',
    right: 15,
    bottom: 140,
    backgroundColor: 'white',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
    zIndex: 20,
  },

  // === Location emoji/text inside the button ===
  myLocationText: {
    fontSize: 24,
  },
});