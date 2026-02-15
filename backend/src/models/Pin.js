/* Defines a mongoose model for "Pins" for storing data related to
   pins, including title, description, creator, etc */
import mongoose from "mongoose";

const pinSchema = new mongoose.Schema(
  {
    // Title given to event
    title: {
      type: String,
      required: true,
      trim: true,
    },
    // Details about event
    description: {
      type: String,
      required: true,
      trim: true,
    },
    // Username of person who created pin
    creator: {
      type: String,
      default: "Anonymous",
    },
    // User ID of person who created pin 
    creatorId: {
      type: String,
      default: "Anonymous",
    },
    // Color of pin
    pinColor: {
      type: String,
      default: "red",
    },
    // Event categories (sports, study group, etc.)
    categories: {
      type: [String],
      default: [],
    },
    // Header image for the event
    headerImage: {
      type: String,
      default: null,
    },
    // Additional event images (gallery)
    eventImages: {
      type: [String],
      default: [],
    },
    // List of attendees (references to User IDs)
    attendees: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    // Event date (YYYY-MM-DD)
    date: {
      type: String,
      required: true,
    },
    // Event time (HH:MM)
    time: {
      type: String,
      required: true,
    },
    // Coordinate markers on Google Maps API
    latitude: {
      type: Number,
      required: true,
    },
    longitude: {
      type: Number,
      required: true,
    },
    // if attendees have gotten a push notification yet
    notified: { 
      type: Boolean, 
      default: false 
    },
  },
  // automatically adds createdAt and updatedAt, helpful for
  // sorting events, showing how old a pin is,, etc.
  { timestamps: true }
);

export default mongoose.model("Pin", pinSchema);
