import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import env from '../env.json';
import * as Device from 'expo-device';

interface RegisterPushProps {
  userId: string;
}


//  registers the device for push notifications and sends the token to the backend
export async function registerNotifs(userId: string): Promise<string | undefined> {
  let token: string | undefined;

    // checks if already registered
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    // asks for permission if not registered
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    // stop if declined notifications
    if (finalStatus !== 'granted') return;

    // checks if physical device
    if (!Device.isDevice) {
      console.log("Must use a physical device for push notifications");
      return;
    }   

    // get expo push token
    const tokenData = await Notifications.getExpoPushTokenAsync();
    token = tokenData.data;

    // send token to database
    await fetch(`${env.TEST_URL}/api/notifications/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, token }),
    });

  return token;
}
