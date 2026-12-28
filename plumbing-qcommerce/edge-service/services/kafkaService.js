if (process.env.NODE_ENV !== 'test' && process.env.DOTENV_CONFIG_PATH !== 'none') {
    require('dotenv').config();
}
const { Kafka } = require('kafkajs');
const { findNearbyDeliveryPartners } = require('./deliveryService');

const KAFKA_BROKER = (process.env.KAFKA_BROKER || '').trim();
const kafka = KAFKA_BROKER
    ? new Kafka({
        clientId: 'edge-gateway',
        brokers: KAFKA_BROKER.split(',').map(b => b.trim()).filter(Boolean)
    })
    : null;

const consumer = kafka ? kafka.consumer({ groupId: 'edge-websocket-group' }) : null;
const producer = kafka ? kafka.producer() : null;

async function processWithRetryAndDlq({
    topic,
    message,
    handler,
    dlqProducer = producer,
    maxRetries = 3,
    baseDelayMs = 150
}) {
    let lastError = null;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            await handler();
            return { ok: true, attempts: attempt, dlq: false };
        } catch (err) {
            lastError = err;
            console.warn(`[KAFKA-RETRY] ${topic} attempt ${attempt}/${maxRetries} failed: ${err.message}`);
            if (attempt < maxRetries && baseDelayMs > 0) {
                await new Promise(resolve => setTimeout(resolve, baseDelayMs * Math.pow(2, attempt - 1)));
            }
        }
    }

    const dlqTopic = `${topic}.dlq`;
    const envelope = {
        originalTopic: topic,
        error: lastError ? lastError.message : 'Unknown error',
        attempts: maxRetries,
        payload: message && message.value ? message.value.toString() : null,
        failedAt: new Date().toISOString()
    };
    try {
        if (dlqProducer && typeof dlqProducer.send === 'function') {
            await dlqProducer.send({
                topic: dlqTopic,
                messages: [{ value: JSON.stringify(envelope) }]
            });
            console.error(`[KAFKA-DLQ] Routed failed message from ${topic} to ${dlqTopic}`);
        }
    } catch (dlqErr) {
        console.error(`[KAFKA-DLQ] CRITICAL: Failed to publish to ${dlqTopic}: ${dlqErr.message}`);
    }
    return { ok: false, attempts: maxRetries, dlq: true, dlqTopic, error: envelope.error };
}

/**
 * Shared helper: find nearby delivery partners and broadcast a DELIVERY_JOB_OFFER.
 * Works for both regular product orders AND plumber mid-job material orders.
 */
async function dispatchDeliveryPartners(io, data) {
    const nearbyPartners = await findNearbyDeliveryPartners(data.storeLongitude, data.storeLatitude, 10);
    const top3 = nearbyPartners.slice(0, 3);

    if (top3.length === 0) {
        console.log(`No active delivery partners found near store.`);
        return;
    }

    for (const partner of top3) {
        io.to(`delivery_${partner.partnerId}`).emit('DELIVERY_JOB_OFFER', {
            orderId: data.orderId,
            storeId: data.storeId,
            customerId: data.customerId,
            serviceOrderId: data.serviceOrderId || null,  // Phase 3 — present for material orders
            distance: partner.distance
        });
        console.log(`Pushed DELIVERY_JOB_OFFER for order ${data.orderId} to delivery_${partner.partnerId}`);
    }
}

async function connectKafka(io) {
    if (!kafka || !consumer) {
        console.log('[KAFKA] Disabled (KAFKA_BROKER not configured).');
        return;
    }
    try {
        await consumer.connect();
        await producer.connect().catch(err => console.warn('[KAFKA] DLQ producer unavailable:', err.message));
        console.log(`Kafka Consumer connected to ${KAFKA_BROKER}`);

        await consumer.subscribe({ topic: 'order-accepted', fromBeginning: false });
        await consumer.subscribe({ topic: 'order-confirmed', fromBeginning: false });
        await consumer.subscribe({ topic: 'material-request-created', fromBeginning: false });
        await consumer.subscribe({ topic: 'material-order-confirmed', fromBeginning: false });

        await consumer.run({
            eachMessage: async ({ topic, partition, message }) => {
                const eventValue = message.value.toString();
                const headers = message.headers;
                console.log(`[KAFKA] Topic: ${topic} | Value: ${eventValue}`);
                if (headers && Object.keys(headers).length > 0) {
                    console.log(`[KAFKA] Headers:`, JSON.stringify(headers));
                }
                
                // Format: ORDER_ACCEPTED:123:PLUMBER:45:CUSTOMER:99
                if (topic === 'order-accepted') {
                    const parts = eventValue.split(':');
                    if (parts.length === 6) {
                        const orderId = parts[1];
                        const plumberId = parts[3];
                        const customerId = parts[5];

                        // Bounce event back to specific customer's WebSocket room
                        io.to(`customer_${customerId}`).emit('PLUMBER_ASSIGNED', {
                            orderId,
                            plumberId,
                            message: "A plumber has accepted your order and is en route!"
                        });
                        console.log(`Pushed PLUMBER_ASSIGNED to customer_${customerId}`);
                    }
                }

                if (topic === 'order-confirmed') {
                    await processWithRetryAndDlq({
                        topic,
                        message,
                        handler: async () => {
                            const data = JSON.parse(eventValue);
                            console.log(`[KAFKA] Order confirmed:`, data);
                            await dispatchDeliveryPartners(io, data);
                        }
                    });
                }

                // Phase 3: Plumber raised a mid-job material request
                // → Push a payment approval prompt to the customer
                if (topic === 'material-request-created') {
                    await processWithRetryAndDlq({
                        topic,
                        message,
                        handler: async () => {
                            const data = JSON.parse(eventValue);
                            console.log(`[KAFKA] Material request created:`, data);
                            io.to(`customer_${data.customerId}`).emit('MATERIAL_PAYMENT_REQUIRED', {
                                productOrderId: data.productOrderId,
                                serviceOrderId: data.serviceOrderId,
                                plumberName: data.plumberName,
                                totalAmount: data.totalAmount,
                                message: `Your plumber ${data.plumberName} needs parts for the job. Please approve the payment of ₹${data.totalAmount}.`
                            });
                            console.log(`Pushed MATERIAL_PAYMENT_REQUIRED to customer_${data.customerId}`);
                        }
                    });
                }

                // Phase 3: Customer paid for parts → trigger delivery dispatch
                // AND notify the on-site plumber that parts are en route
                if (topic === 'material-order-confirmed') {
                    await processWithRetryAndDlq({
                        topic,
                        message,
                        handler: async () => {
                            const data = JSON.parse(eventValue);
                            console.log(`[KAFKA] Material order confirmed:`, data);
                            await dispatchDeliveryPartners(io, data);
                            // Notify the plumber at the job site
                            if (data.serviceOrderId) {
                                io.to(`service_${data.serviceOrderId}`).emit('PARTS_EN_ROUTE', {
                                    productOrderId: data.orderId,
                                    message: 'Parts approved and a delivery partner has been dispatched to your location.'
                                });
                                console.log(`Pushed PARTS_EN_ROUTE to service_${data.serviceOrderId} room`);
                            }
                        }
                    });
                }
            },
        });
    } catch (error) {
        console.error('Error connecting to Kafka:', error);
    }
}

module.exports = { connectKafka, processWithRetryAndDlq };
