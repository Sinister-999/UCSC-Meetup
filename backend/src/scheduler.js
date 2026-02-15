import mongoose from "mongoose";
import cron from "node-cron";
import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

import Pin from "./models/Pin.js";
import User from "./models/User.js";
import { sendBulkPushNotifications } from "./lib/pushnotif.js";

// Connect to MongoDB
import { connectDB } from "./lib/db.js";
connectDB();


// checks every minute
cron.schedule("* * * * *", async () => {
  console.log("Checking for pins to notify...");

  const now = new Date(); // current utc time

  // find pins not notified
  const pins = await Pin.find({ 
    notified: false 
  }).populate("attendees");

  // finds pins past the specified time
  const pastPins = pins.filter(p => {
    const eventDate = new Date(`${p.date}T${p.time}:00-08:00`); // convert pst to utc
    return eventDate <= now;
  });
  
  // checks each attendee if they have a pushtoken then creates a message object for each attendee
  for (const pin of pastPins) {
    console.log(`Pin "${pin.title}" (_id: ${pin._id}) needs notification!`);
    const messages = pin.attendees
      .filter(u => u.expoPushToken) // filters to attendees that have enabled notifications
      .map(u => {  // creates a notification object for each attendee
        console.log(`Sending notification for pin "${pin.title}" to user ${u._id} (token: ${u.expoPushToken})`);
        return {     
          to: u.expoPushToken,
          title: 'Event starting soon!',
          body: pin.title,
        }
      });
    
    // sends all the messages
    await sendBulkPushNotifications(messages);

    // mark pin as notified so it doesn't send again
    pin.notified = true;
    await pin.save();
  }
});
