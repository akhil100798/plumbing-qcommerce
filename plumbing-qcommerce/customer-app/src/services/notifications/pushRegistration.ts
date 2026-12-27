import { apiClient } from '../apiClient';

export type PushPlatform = 'IOS' | 'ANDROID' | 'WEB';

export interface PushRegistrationResult {
  registered: boolean;
  token?: string;
  reason?: string;
}

/**
 * Registers the current device's Expo/FCM/APNs push token with FixKart backend.
 * Uses dynamic require so web/unit-test environments without native expo-notifications
 * fail gracefully instead of crashing bundle startup.
 */
export async function registerCustomerPushToken(platform: PushPlatform): Promise<PushRegistrationResult> {
  if (platform === 'WEB') {
    return { registered: false, reason: 'Web push not enabled' };
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Notifications = require('expo-notifications');
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') {
      return { registered: false, reason: 'Permission denied' };
    }
    if (platform === 'ANDROID' && Notifications.setNotificationChannelAsync) {
      await Notifications.setNotificationChannelAsync('order-updates', {
        name: 'Order & Service Updates',
        importance: Notifications.AndroidImportance?.HIGH ?? 4,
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
