/* Defines the routes for creating a new pin (event) and fetching
   all pins. Currently, no authentication is enforced here. */
import Pin from "../models/Pin.js";
import User from "../models/User.js";
import express from "express";

const router = express.Router();

// Route 1 - POST / - Create new pin
router.post("/", async (req, res) => {
  console.log("POST /api/pins hit:", req.body);

  try {
    const { date, time } = req.body;

    if (!date || !time) {
      return res.status(400).json({
        error: "Date and time are required for event creation",
        received: { date, time }
      });
    }

    const newPin = new Pin(req.body);
    await newPin.save();
    
    console.log("Pin saved to DB:", newPin.toObject());

    // Populate attendees (normally empty at creation)
    const populated = await newPin.populate("attendees", "username profileImage");
    
    console.log("Returning populated pin:", populated.toObject());

    res.status(201).json(populated);
  } catch (err) {
    console.error("Error creating pin:", err);
    res.status(500).json({ error: err.message });
  }
});

// Route 2 - GET / - Get all pins
router.get("/", async (req, res) => {
  console.log("GET /api/pins hit");

  try {
    const pins = await Pin.find()
      .sort({ createdAt: -1 })
      .populate("attendees", "username profileImage");

    console.log(`Returning ${pins.length} pins`);
    if (pins.length > 0) {
      console.log("Sample pin:", pins[0].toObject());
    }

    res.status(200).json(pins);
  } catch (err) {
    console.error("Error fetching pins:", err);
    res.status(500).json({ error: err.message });
  }
});

// Route 3 - POST /:id/join - Join an event
router.post('/:id/join', async (req, res) => {
  const { user } = req.body; // expects user (username or id)
  console.log(`JOIN route hit - Event ID: ${req.params.id}, User: ${user}`);
  
  try {
    if (!user) {
      return res.status(400).json({ error: 'User is required' });
    }

    // Confirm user exists
    const existingUser = await User.findById(user);
    if (!existingUser) return res.status(404).json({ error: "User not found" });
    
    // Confirm event exists
    const pin = await Pin.findById(req.params.id);
    if (!pin) {
      console.log(`Pin not found: ${req.params.id}`);
      return res.status(404).json({ error: 'Event not found' });
    }
    
    // Prevent double joining
    if (pin.attendees.some(a => a.toString() === user)) {
      console.log(`User ${user} already joined event ${req.params.id}`);
      return res.status(400).json({ error: 'Already joined' });
    }
    
    pin.attendees.push(user);
    await pin.save();

    const populated = await pin.populate("attendees", "username profileImage");

    console.log(`User ${user} joined event ${req.params.id}`);
    res.status(200).json(populated);

  } catch (err) {
    console.error('Error in join route:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route 3.5 - POST /:id/leave - Leave an event
router.post('/:id/leave', async (req, res) => {
  const { user } = req.body; // expects user (username or id)
  console.log(`LEAVE route hit - Event ID: ${req.params.id}, User: ${user}`);
  
  try {
    if (!user) {
      return res.status(400).json({ error: 'User is required' });
    }
    
    // Confirm event exists
    const pin = await Pin.findById(req.params.id);
    if (!pin) {
      console.log(`Pin not found: ${req.params.id}`);
      return res.status(404).json({ error: 'Event not found' });
    }
    
    // Confirm user is attendee
    if (!pin.attendees.some(a => a.toString() === user)) {
      console.log(`User ${user} not in attendees of event ${req.params.id}`);
      return res.status(400).json({ error: 'Not an attendee' });
    }
    
    // Remove matching ObjectId
    pin.attendees = pin.attendees.filter(a => a.toString() !== user);
    await pin.save();

    const populated = await pin.populate("attendees", "username profileImage");
    console.log(`User ${user} left event ${req.params.id}`);
    res.status(200).json(populated);
  } catch (err) {
    console.error('Error in leave route:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route 3.75 - PUT /:id - Update event (creator-only)
router.put('/:id', async (req, res) => {
  const { user, ...updateData } = req.body;
  console.log(`PUT route hit - Event ID: ${req.params.id}, User: ${user}`);
  
  try {
    if (!user) {
      return res.status(400).json({ error: 'User is required' });
    }
    
    // Confirm event exists
    const pin = await Pin.findById(req.params.id);
    if (!pin) {
      console.log(`Pin not found: ${req.params.id}`);
      return res.status(404).json({ error: 'Event not found' });
    }
    
    // Check whether user is creator of event
    if (pin.creator !== user) {
      console.log(`User ${user} is not creator of event ${req.params.id} (creator: ${pin.creator})`);
      return res.status(403).json({ error: 'Only creator can edit' });
    }
    
    // Update allowed fields including images
    const allowedUpdates = ['title', 'description', 'pinColor', 'categories', 'date', 'time', 'latitude', 'longitude', 'headerImage', 'eventImages'];
    allowedUpdates.forEach(field => {
      if (updateData[field] !== undefined) {
        pin[field] = updateData[field];
      }
    });
    
    await pin.save();
    const populated = await pin.populate('attendees', 'username profileImage');
    
    console.log(`Event ${req.params.id} updated by ${user}`);
    res.status(200).json(populated);
  } catch (err) {
    console.error('Error in update route:', err);
    res.status(500).json({ error: err.message });
  }
});

// Route 4 - DELETE /:id - Delete event (creator-only)
router.delete('/:id', async (req, res) => {
  const { user } = req.body; // expects user (username or id)
  console.log(`DELETE route hit - Event ID: ${req.params.id}, User: ${user}`);
  
  try {
    if (!user) {
      return res.status(400).json({ error: 'User is required' });
    }
    
    // Confirm event exists
    const pin = await Pin.findById(req.params.id);
    if (!pin) {
      console.log(`Pin not found: ${req.params.id}`);
      return res.status(404).json({ error: 'Event not found' });
    }
    
    // Confirm whether it's the user trying to delete
    if (pin.creator !== user) {
      console.log(`User ${user} is not creator of event ${req.params.id} (creator: ${pin.creator})`);
      return res.status(403).json({ error: 'Only creator can delete' });
    }
    
    await pin.deleteOne();
    console.log(`Event ${req.params.id} deleted by ${user}`);
    res.status(200).json({ message: 'Event deleted' });
  } catch (err) {
    console.error('Error in delete route:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
