import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { apiClient } from '../api/axiosClient';

export type PushPlatform = 'IOS' | 'ANDROID' | 'WEB';

export interface PushRegistrationResult {
  registered: boolean;
  token?: string;
  reason?: string;
}

/**
 * Registers the store partner device's high-priority Expo/FCM/APNs push token
 * with FixKart backend and configures the urgent incoming-order channel on Android.
 * Safely degrades on web and simulators without crashing app startup.
 */
export async function registerStorePushToken(platform: PushPlatform): Promise<PushRegistrationResult> {
  if (platform === 'WEB') {
    return { registered: false, reason: 'Web push not enabled' };
  }
  if (!Device.isDevice) {
    return { registered: false, reason: 'Physical device required for push notifications' };
  }
  try {
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') {
      return { registered: false, reason: 'Permission denied' };
    }
    if (platform === 'ANDROID') {
      await Notifications.setNotificationChannelAsync('urgent-store-orders', {
        name: 'Incoming Store Orders',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 600, 250, 600],
      });
    }
    const tokenResp = await Notifications.getExpoPushTokenAsync();
    const token: string | undefined = tokenResp?.data;
    if (!token) {
      return { registered: false, reason: 'Empty token returned' };
    }
    await apiClient.post('/api/v1/devices/register', {
      token,
      platform,
      appType: 'STORE',
    });
    return { registered: true, token };
  } catch (err: any) {
    return { registered: false, reason: err?.message || 'Push registration unavailable' };
  }
}

export async function unregisterStorePushToken(token: string): Promise<void> {
  if (!token) return;
  await apiClient.delete('/api/v1/devices/unregister', { data: { token } });
}
