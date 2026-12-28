import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { apiClient } from '../apiClient';

export type PushPlatform = 'IOS' | 'ANDROID' | 'WEB';

export interface PushRegistrationResult {
  registered: boolean;
  token?: string;
  reason?: string;
}

/**
 * Registers the current device's Expo/FCM/APNs push token with FixKart backend.
 * Safely degrades on web and simulators without crashing app startup.
 */
export async function registerCustomerPushToken(platform: PushPlatform): Promise<PushRegistrationResult> {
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
      await Notifications.setNotificationChannelAsync('order-updates', {
        name: 'Order & Service Updates',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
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
      appType: 'CUSTOMER',
    });
    return { registered: true, token };
  } catch (err: any) {
    return { registered: false, reason: err?.message || 'Push registration unavailable' };
  }
}

export async function unregisterCustomerPushToken(token: string): Promise<void> {
  if (!token) return;
  await apiClient.delete('/api/v1/devices/unregister', { data: { token } });
}
