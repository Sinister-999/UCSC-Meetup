/* A file with two functions:
sendPushNotification - takes in the user's push token, with the title and body of the message and sends a notification through expo
sendBulkPushNotifications - calls sendPushNotifications for a list of attendees
*/

// https://docs.expo.dev/push-notifications/sending-notifications/ 

import fetch from 'node-fetch';

// sends a single push notification
async function sendPushNotification({ to, title, body, data, sound = 'default' }) {
    // token should start with ExponentPushToken
  if (!to.startsWith('ExponentPushToken')) {
    console.warn(`Skipping invalid token: ${to}`);
    return;
  }

  // POST request to expo push notification api
  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        host: 'exp.host',
        accept: 'application/json',
        'accept-encoding': 'gzip, deflate',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ to, title, body, data, sound }),
    });

    // Logs notifications sent and errors
    const dataResp = await response.json();
    if (dataResp.errors) {
      console.error('Push notification error:', dataResp.errors);
    } else {
      console.log('Push notification sent:', dataResp);
    }
  } catch (err) {
    console.error('Failed to send push notification:', err);
  }
}

// parameter is a list of push notification bodies, should include: to, title, body and optionally data and sound
// sends multiple notifications by calling sendPushNotification
export async function sendBulkPushNotifications(messages) {
  await Promise.all(messages.map(msg => sendPushNotification(msg)));
}
