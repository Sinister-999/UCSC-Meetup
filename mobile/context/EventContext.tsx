/* Manages all event-related (pin-related) states. Global storage
   for pins, API layer for fetching pins from backend, provider
   of functons like addEvent(), updateEvent(), and refreshEvents(),
   houses selectedEvent (currently tapped pin), and provides a 
   real-time auto-refresh system (updates every 60 seconds */
import React, { createContext, useContext, useState, useEffect } from 'react';
import env from "../env.json"; // contains API URL (TEST_URL)

// Defines the shape of an event/pin object
export type EventItem = {
  _id?: string;
  title: string;
  description: string;
  creator?: string;
  creatorId?: string;
  pinColor: string;
  categories?: string[];
  headerImage?: string;
  eventImages?: string[];
  attendees?: { 
    _id: string; 
    username: string; 
    profileImage?: string 
  }[];
  latitude: number;
  longitude: number;
  // Event date and time (may be missing for old events)
  date?: string;  // YYYY-MM-DD format
  time?: string;  // HH:MM format
  notified?: boolean;
};

// Documents what the context will provide
type EventContextType = {
  events: EventItem[]; // array of all events fetched from backend
  addEvent: (event: Omit<EventItem, 'id'>) => Promise<void>; // creates new event and sends to backend
  updateEvent: (id: string, updatedEvent: Partial<EventItem>, username: string) => Promise<void>; // modifies existing event
  selectedEvent: EventItem | null; // currently clicked pin on map
  selectEvent: (event: EventItem | null) => void; // updates selectedEvent
  refreshEvents: () => Promise<void>; // manually reloads event
  joinEvent: (id: string, user: string) => Promise<void>;
  leaveEvent: (id: string, user: string) => Promise<void>;
  deleteEvent: (id: string, username: string, userId: string) => Promise<void>;
  addEventToUser: (userId: string, eventId: string) => Promise<void>;
  removeEventFromUser: (userId: string, eventId: string) => Promise<void>;
  addAttendingEventToUser: (userId: string, eventId: string) => Promise<void>;
  removeAttendingEventFromUser: (userId: string, eventId: string) => Promise<void>;
};

// Create context
const EventContext = createContext<EventContextType>({
  events: [],
  addEvent: async () => {},
  updateEvent: async () => {},
  selectedEvent: null,
  selectEvent: () => {},
  refreshEvents: async () => {},
  joinEvent: async () => {},
  leaveEvent: async () => {},
  deleteEvent: async () => {},
  addEventToUser: async () => {},
  removeEventFromUser: async () => {},
  addAttendingEventToUser: async() => {},
  removeAttendingEventFromUser: async() => {}
});

// Connects mobile app -> backend pins API
const API_URL = `${env.TEST_URL}/api/pins`;

// Helper function to get event status
export const getEventStatus = (event: EventItem): 'upcoming' | 'ongoing' | 'ended' => {
  if (!event.date || !event.time) return 'upcoming';
  
  try {
    const now = new Date();
    const eventDateTime = new Date(`${event.date}T${event.time}:00`);
    const eventEndTime = new Date(eventDateTime.getTime() + 60 * 60 * 1000); // +1 hour
    
    if (now < eventDateTime) return 'upcoming';
    if (now >= eventDateTime && now <= eventEndTime) return 'ongoing';
    return 'ended';
  } catch (error) {
    console.error('Error parsing event date/time:', error);
    return 'upcoming';
  }
};

// Helper function to check if event should be deleted (more than 1 hour past start)
export const shouldDeleteEvent = (event: EventItem): boolean => {
  return getEventStatus(event) === 'ended';
};

// Makes event data available anywhere
export const EventProvider = ({ children }: { children: React.ReactNode }) => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  // Load all events from backend
  const fetchEvents = async () => {
    try {
      const response = await fetch(API_URL); // backend route
      const data = await response.json();
      
      // Filter out events that ended more than 1 hour ago
      const activeEvents = data.filter((event: EventItem) => !shouldDeleteEvent(event));
      
      // Delete expired events from backend
      const expiredEvents = data.filter((event: EventItem) => shouldDeleteEvent(event));
      for (const event of expiredEvents) {
        if (event._id && event.creator) {
          try {
            await fetch(`${API_URL}/${event._id}`, {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ user: event.creator }),
            });
            console.log(`Auto-deleted expired event: ${event.title}`);
          } catch (err) {
            console.error(`Failed to auto-delete event ${event._id}:`, err);
          }
        }
      }
      
      setEvents(activeEvents);
    } catch (error) {
      console.error('Error fetching events:', error);
    }
  };

  // Add a new event + send to backend
  const addEvent = async (event: Omit<EventItem, '_id'>) => {
    try {
      console.log('=== EventContext.addEvent called ===');
      console.log('Event object:', JSON.stringify(event, null, 2));
      console.log('Date field:', event.date);
      console.log('Time field:', event.time);
      
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
      });
      
      console.log('Response status:', response.status);
      const savedEvent = await response.json();
      console.log('Saved event from backend:', JSON.stringify(savedEvent, null, 2));

    // Add event ID to user.createdEvents
    if (savedEvent._id && savedEvent.creatorId) {
      await fetch(`${env.TEST_URL}/api/users/${savedEvent.creatorId}/add-created-event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: savedEvent._id }),
      });
    }
      
      setEvents(prev => [...prev, savedEvent]); // Add backend-confirmed event
    } catch (error) {
      console.error('Error adding event:', error);
    }
  };

  // Modify an existing event
  const updateEvent = async (id: string, updatedEvent: Partial<EventItem>, username: string) => {
    try {
      console.log('=== updateEvent called ===');
      console.log('Event ID:', id);
      console.log('Update data:', JSON.stringify({ ...updatedEvent, user: username }, null, 2));
      
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...updatedEvent, user: username }),
      });

      console.log('Update response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Update failed:', errorData);
        throw new Error(errorData.error || `Failed to update event ${id}`);
      }

      const savedEvent = await response.json();
      console.log('Updated event:', savedEvent);

      // Update the local list
      setEvents((prev) =>
        prev.map((event) => (event._id === id ? savedEvent : event))
      );
    } catch (error) {
      console.error('Error updating event:', error);
      throw error; // Re-throw so the UI can show the error
    }
  };

  // Highlight a pin
  const selectEvent = (event: EventItem | null) => setSelectedEvent(event);

  // Auto-refresh system
  useEffect(() => {
    fetchEvents(); // Load events once on app start
    const interval = setInterval(fetchEvents, 60000); // Refresh every 1 min
    return () => clearInterval(interval);
  }, []);

  // Join an event
  const joinEvent = async (id: string, userId: string) => {
    try {
      const res = await fetch(`${API_URL}/${id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: userId }),
      });


      const updated = await res.json();


      if (!res.ok) throw new Error(updated.error || "Failed to join event");


      // Update events array
      setEvents(prev =>
        prev.map(event => (event._id === id ? updated : event))
      );


      // Add event to user's attending list
      await addAttendingEventToUser(userId, id);
    } catch (err) {
      console.error("Error joining event:", err);
      throw err;
    }
  };

  // Leave an event
  const leaveEvent = async (id: string, userId: string) => {
    try {
      const res = await fetch(`${API_URL}/${id}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: userId }),
      });

      const updated = await res.json();

      if (!res.ok) throw new Error(updated.error || "Failed to leave event");

      setEvents(prev =>
        prev.map(event => (event._id === id ? updated : event))
      );
    } catch (err) {
      console.error("Error leaving event:", err);
      throw err;
    }
  };


  // Delete event (creator only)
  const deleteEvent = async (id: string, username: string, userId: string) => {
    try {
      const res = await fetch(`${API_URL}/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: username }),
      });

      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to delete event");

      setEvents(prev => prev.filter(event => event._id !== id));
      await removeEventFromUser(userId, id);
    } catch (err) {
      console.error("Error deleting event:", err);
      throw err;
    }
  };

  // Add created event to user's data
  const addEventToUser = async (userId: string, eventId: string) => {
    await fetch(`${env.TEST_URL}/api/users/${userId}/add-created-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId }),
    });
  };

  // Delete created event from user's data
  const removeEventFromUser = async (userId: string, eventId: string) => {
    await fetch(`${env.TEST_URL}/api/users/${userId}/remove-created-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId }),
    });
  };

  // Add event to user's attendingEvents
  const addAttendingEventToUser = async (userId: string, eventId: string) => {
    await fetch(`${env.TEST_URL}/api/users/${userId}/add-attending-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId }),
    });
  };

  // Remove event from user's attendingEvents
  const removeAttendingEventFromUser = async (userId: string, eventId: string) => {
    await fetch(`${env.TEST_URL}/api/users/${userId}/remove-attending-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId }),
    });
  };

  return (
    <EventContext.Provider value={{ events, addEvent, updateEvent, selectedEvent, selectEvent, refreshEvents: fetchEvents, joinEvent, leaveEvent, deleteEvent, addEventToUser, removeEventFromUser, addAttendingEventToUser, removeAttendingEventFromUser }}>
      {children}
    </EventContext.Provider>
  );
};

export const useEvents = () => useContext(EventContext);