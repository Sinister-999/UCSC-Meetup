/* Defines routes for adding/removing created events and attending
   events from the userSchema and a route for fetching a user's
   profile  */
import express from "express";
import User from "../models/User.js";

const router = express.Router();

// Route 1 - POST /:id/add-created-event - Add event to user's createdEvents
router.post("/:id/add-created-event", async (req, res) => {
  const { eventId } = req.body;

  try {
    const user = await User.findById(req.params.id);
    user.createdEvents.push(eventId);
    await user.save();

    res.json({ success: true, message: "Event added to createdEvents" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Route 2 - POST /:id/remove-created-event
router.post("/:id/remove-created-event", async (req, res) => {
  const { eventId } = req.body;

  try {
    const user = await User.findById(req.params.id);

    user.createdEvents = user.createdEvents.filter(
      (id) => id.toString() !== eventId
    );

    await user.save();

    res.json({ success: true, message: "Event removed from createdEvents" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Route 3 - POST /:id/add-attending-event - Add event to user's attendingEvents
router.post("/:id/add-attending-event", async (req, res) => {
  const { eventId } = req.body;

  try {
    const user = await User.findById(req.params.id);

    if (!user.attendingEvents.includes(eventId)) {
      user.attendingEvents.push(eventId);
    }

    await user.save();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Route 4 - POST /:id/remove-attending-event Remove event from attendingEvents
router.post("/:id/remove-attending-event", async (req, res) => {
  const { eventId } = req.body;

  try {
    const user = await User.findById(req.params.id);
    user.attendingEvents = user.attendingEvents.filter(
      (id) => id.toString() !== eventId
    );

    await user.save();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Route 5 - GET /:id - Get a user by ID (for viewing other profiles)
router.get("/:id", async (req, res) => {
  console.log("GET /user/:id HIT with", req.params.id);
  try {
    const user = await User.findById(req.params.id)
      .populate("createdEvents")
      .populate("attendingEvents");

    if (!user) return res.status(404).json({ error: "User not found" });

    res.json(user);
  } catch (err) {
     console.error("Error in GET /profile/:id:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;