const axios = require('axios');
const { redis } = require('./redisService');

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
const DELIVERY_PARTNER_GEO_KEY = 'delivery_partners_location';
const DELIVERY_PARTNER_HEARTBEAT_PREFIX = 'delivery:heartbeat:';
const DELIVERY_PARTNER_TTL_SECONDS = 300; // 5 minutes TTL to prevent phantom dispatch

/**
 * Updates a delivery partner's live location using Redis Geo-indexing and companion TTL key
 */
async function updateDeliveryPartnerLocation(partnerId, longitude, latitude) {
    await redis.geoadd(DELIVERY_PARTNER_GEO_KEY, longitude, latitude, String(partnerId));
    await redis.set(`${DELIVERY_PARTNER_HEARTBEAT_PREFIX}${partnerId}`, Date.now().toString(), 'EX', DELIVERY_PARTNER_TTL_SECONDS);
    console.log(`Updated live location for Delivery Partner ${partnerId} (TTL: ${DELIVERY_PARTNER_TTL_SECONDS}s)`);
}

/**
 * Removes a disconnected delivery partner from geo index and heartbeat key
 */
async function removeDeliveryPartnerLocation(partnerId) {
    if (!partnerId) return;
    await Promise.all([
        redis.zrem(DELIVERY_PARTNER_GEO_KEY, String(partnerId)),
        redis.del(`${DELIVERY_PARTNER_HEARTBEAT_PREFIX}${partnerId}`)
    ]);
    console.log(`[GEO-EVICT] Removed disconnected delivery partner ${partnerId} from ${DELIVERY_PARTNER_GEO_KEY}`);
}

/**
 * Finds all active delivery partners within a certain radius, evicting expired offline partners
 */
async function findNearbyDeliveryPartners(longitude, latitude, radiusKm = 10) {
    if (process.env.MOCK_EDGE === 'true') {
        return [
            { partnerId: '1', distance: 0.8 },
            { partnerId: '2', distance: 1.9 }
        ];
    }
    let nearby = [];
    try {
        nearby = await redis.geosearch(
            DELIVERY_PARTNER_GEO_KEY,
            'FROMLONLAT',
            longitude,
            latitude,
            'BYRADIUS',
            radiusKm,
            'km',
            'WITHDIST',
            'ASC'
        );
    } catch (err) {
        try {
            nearby = await redis.georadius(
                DELIVERY_PARTNER_GEO_KEY,
                longitude,
                latitude,
                radiusKm,
                'km',
                'WITHDIST',
                'ASC'
            );
        } catch (innerErr) {
            console.error('Redis delivery GEO query failed:', innerErr.message);
            return [];
        }
    }

    if (!Array.isArray(nearby) || nearby.length === 0) {
        return [];
    }

    const activePartners = [];
    for (const res of nearby) {
        const partnerId = res[0];
        const distance = parseFloat(res[1]);
        const heartbeatKey = `${DELIVERY_PARTNER_HEARTBEAT_PREFIX}${partnerId}`;
        const isAlive = await redis.exists(heartbeatKey);
        if (isAlive) {
            activePartners.push({ partnerId, distance });
        } else {
            await redis.zrem(DELIVERY_PARTNER_GEO_KEY, String(partnerId)).catch(() => {});
            console.log(`[GEO-EVICT] Evicted offline delivery partner ${partnerId} from ${DELIVERY_PARTNER_GEO_KEY}`);
        }
    }

    return activePartners;
}

/**
 * Generates OTP by requesting it from the backend
 */
async function generateOtp(orderId, authHeader) {
    try {
        const response = await axios.post(`${BACKEND_URL}/api/v1/delivery/${orderId}/otp/generate`, {}, {
            headers: {
                Authorization: authHeader || ''
            }
        });
        return response.data.otp || response.data;
    } catch (error) {
        console.error(`Failed to generate OTP via backend: ${error.message}`);
        // Secure random generator fallback for local testing if explicitly configured
        if (process.env.MOCK_EDGE === 'true') {
            const crypto = require('crypto');
            return String(crypto.randomInt(1000, 10000));
        }
        throw new Error(error.response?.data?.message || error.message);
    }
}

/**
 * Verifies OTP by requesting it from the backend
 */
async function verifyOtp(orderId, inputOtp, authHeader) {
    try {
        const response = await axios.post(`${BACKEND_URL}/api/v1/delivery/${orderId}/verify-otp`, {
            otp: String(inputOtp)
        }, {
            headers: {
                Authorization: authHeader || ''
            }
        });
        return response.data === true;
    } catch (error) {
        console.error(`Failed to verify OTP via backend: ${error.message}`);
        if (process.env.MOCK_EDGE === 'true') {
            return String(inputOtp) === '1234';
        }
        return false;
    }
}

module.exports = {
    DELIVERY_PARTNER_GEO_KEY,
    DELIVERY_PARTNER_HEARTBEAT_PREFIX,
    DELIVERY_PARTNER_TTL_SECONDS,
    updateDeliveryPartnerLocation,
    removeDeliveryPartnerLocation,
    findNearbyDeliveryPartners,
    generateOtp,
    verifyOtp
};
