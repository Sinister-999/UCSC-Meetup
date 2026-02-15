import express from 'express';
import User from '../models/User.js';

const router = express.Router();

// saves push token to database
router.post('/token', async (req, res) => {
  const { userId, token } = req.body;

// error if user is not valid or device did not return an expo push token
  if (!userId || !token) {
    return res.status(400).json({ error: 'Missing userId or token' });
  }

// updates database with their expo push token to identify which device to send notifications to
  try {
    const user = await User.findByIdAndUpdate(
      userId,
      { expoPushToken: token },
      { new: true }
    );
    // logs successful save to database or error
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'Push token saved', pushToken: token });
  } catch (err) {
    console.error('Error saving push token:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// clears push token from database (disable notifications)
router.delete('/token', async (req, res) => {
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'Missing userId' });
  }

// deletes push token from user, disabling notifications
  try {
    const user = await User.findByIdAndUpdate(
      userId,
      { expoPushToken: '' },
      { new: true }
    );

    if (!user) return res.status(404).json({ error: 'User not found' });

    res.json({ message: 'Push token removed successfully' });
  } catch (err) {
    console.error('Error removing push token:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;