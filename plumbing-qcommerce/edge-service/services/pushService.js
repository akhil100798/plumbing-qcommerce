const axios = require('axios');

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/**
 * Builds high-priority Expo Push payloads suitable for waking backgrounded
 * Android/iOS partner and store apps with sound.
 */
function buildExpoPushMessages(tokens, { title, body, channelId = 'urgent-jobs', data = {} }) {
    if (!Array.isArray(tokens)) return [];
    return tokens
        .filter(t => typeof t === 'string' && t.startsWith('ExponentPushToken['))
        .map(to => ({
            to,
            title,
            body,
            sound: 'default',
            priority: 'high',
            channelId,
            data
        }));
}

async function sendExpoPush(tokens, payload, httpClient = axios) {
    const messages = buildExpoPushMessages(tokens, payload);
    if (messages.length === 0) {
        return { sent: 0, skipped: true };
    }
    try {
        const headers = {
            'Content-Type': 'application/json',
            Accept: 'application/json'
        };
        if (process.env.EXPO_ACCESS_TOKEN) {
            headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
        }
        const response = await httpClient.post(EXPO_PUSH_URL, messages, {
            headers,
            timeout: 8000
        });
        return { sent: messages.length, status: response.status, skipped: false };
    } catch (err) {
        console.warn('[PUSH] Expo Push API dispatch failed:', err.message);
        return { sent: 0, error: err.message, skipped: false };
    }
}

module.exports = {
    EXPO_PUSH_URL,
    buildExpoPushMessages,
    sendExpoPush
};
