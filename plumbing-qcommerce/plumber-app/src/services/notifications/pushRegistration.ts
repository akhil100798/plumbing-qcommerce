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
 * Registers the service partner device's high-priority Expo/FCM/APNs push token
 * with FixKart backend and configures the urgent job alert channel on Android.
 * Safely degrades on web and simulators without crashing app startup.
 */
export async function registerPartnerPushToken(platform: PushPlatform): Promise<PushRegistrationResult> {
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
      await Notifications.setNotificationChannelAsync('urgent-jobs', {
        name: 'Urgent Job Offers',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 500, 250, 500],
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
      appType: 'PARTNER',
    });
    return { registered: true, token };
  } catch (err: any) {
    return { registered: false, reason: err?.message || 'Push registration unavailable' };
  }
}

export async function unregisterPartnerPushToken(token: string): Promise<void> {
  if (!token) return;
  await apiClient.delete('/api/v1/devices/unregister', { data: { token } });
}
