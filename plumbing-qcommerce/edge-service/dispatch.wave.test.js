import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { buildGeoKey } = require('./services/redisService');
const { startWaveDispatch, acceptOffer, cancelDispatch } = require('./services/dispatchService');
const { buildExpoPushMessages, sendExpoPush } = require('./services/pushService');
const { processWithRetryAndDlq } = require('./services/kafkaService');

function createInMemoryLockRedis() {
  const store = new Map();
  return {
    get: vi.fn(async (k) => store.get(k) ?? null),
    del: vi.fn(async (k) => (store.delete(k) ? 1 : 0)),
    set: vi.fn(async (k, v, ...args) => {
      const hasNx = args.some((a) => String(a).toUpperCase() === 'NX');
      if (hasNx && store.has(k)) return null;
      store.set(k, String(v));
      return 'OK';
    }),
  };
}

describe('Batch 2 — Geo Partitioning, Wave Dispatch, Push & Kafka DLQ', () => {
  afterEach(() => {
    cancelDispatch('job_wave_1');
    cancelDispatch('job_race_1');
  });

  it('builds partitioned geo keys geo:{cityId}:{skillCode}', () => {
    expect(buildGeoKey('Hyderabad', 'plumber')).toBe('geo:hyderabad:PLUMBER');
    expect(buildGeoKey('bengaluru north', 'ac-repair')).toBe('geo:bengaluru_north:AC-REPAIR');
    expect(buildGeoKey()).toBe('geo:default:PLUMBER');
  });

  it('enforces single-winner atomic SET NX EX lock under concurrent accepts', async () => {
    const redisClient = createInMemoryLockRedis();
    const results = await Promise.all([
      acceptOffer({ jobId: 'job_race_1', workerId: '101', redisClient }),
      acceptOffer({ jobId: 'job_race_1', workerId: '202', redisClient }),
      acceptOffer({ jobId: 'job_race_1', workerId: '303', redisClient }),
    ]);

    const winners = results.filter((r) => r.accepted);
    const losers = results.filter((r) => !r.accepted);

    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(2);
    for (const loser of losers) {
      expect(loser.reason).toBe('ALREADY_CLAIMED');
      expect(loser.winnerId).toBe(winners[0].winnerId);
    }
  });

  it('escalates from Wave 1 to Wave 2 when Wave 1 expires unaccepted', async () => {
    vi.useFakeTimers();
    try {
      const redisClient = createInMemoryLockRedis();
      const emitted = [];
      const io = {
        to: (room) => ({
          emit: (event, payload) => emitted.push({ room, event, payload }),
        }),
      };
      const pushSpy = vi.fn();
      const exhaustedSpy = vi.fn();

      await startWaveDispatch({
        io,
        jobId: 'job_wave_1',
        candidates: [
          { workerId: '1', distance: 0.5 },
          { workerId: '2', distance: 1.0 },
          { workerId: '3', distance: 1.5 },
          { workerId: '4', distance: 2.0 },
        ],
        waveSize: 2,
        countdownMs: 5000,
        maxWaves: 2,
        redisClient,
        onPush: pushSpy,
        onExhausted: exhaustedSpy,
      });

      expect(emitted.map((e) => e.room)).toEqual(['plumber_1', 'plumber_2']);
      expect(emitted[0].payload.wave).toBe(1);
      expect(emitted[0].payload.countdownSeconds).toBe(5);
      expect(pushSpy).toHaveBeenCalledTimes(2);

      // Advance past Wave 1 countdown -> triggers Wave 2
      await vi.advanceTimersByTimeAsync(5000);
      expect(emitted.map((e) => e.room)).toEqual([
        'plumber_1',
        'plumber_2',
        'plumber_3',
        'plumber_4',
      ]);
      expect(emitted[2].payload.wave).toBe(2);

      // Advance past Wave 2 countdown -> exhausted callback fires
      await vi.advanceTimersByTimeAsync(5000);
      expect(exhaustedSpy).toHaveBeenCalledWith({ jobId: 'job_wave_1', wavesTried: 2 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('builds and sends high-priority Expo Push payloads with sound & channelId', async () => {
    const tokens = ['ExponentPushToken[partner-1]', 'invalid-token'];
    const msgs = buildExpoPushMessages(tokens, {
      title: 'Urgent Job Request',
      body: 'Tap within 20s to accept',
      channelId: 'urgent-jobs',
      data: { jobId: 'job_123' },
    });

    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toMatchObject({
      to: 'ExponentPushToken[partner-1]',
      priority: 'high',
      sound: 'default',
      channelId: 'urgent-jobs',
      data: { jobId: 'job_123' },
    });

    const mockAxios = { post: vi.fn().mockResolvedValue({ status: 200 }) };
    const res = await sendExpoPush(tokens, { title: 'Test', body: 'Body' }, mockAxios);
    expect(res).toEqual({ sent: 1, status: 200, skipped: false });
    expect(mockAxios.post).toHaveBeenCalledTimes(1);
  });

  it('retries failed Kafka message with backoff and routes to DLQ after maxRetries', async () => {
    const dlqProducer = { send: vi.fn().mockResolvedValue(undefined) };
    const handler = vi.fn().mockRejectedValue(new Error('DB temporarily unavailable'));

    const res = await processWithRetryAndDlq({
      topic: 'order-confirmed',
      message: { value: Buffer.from('{"orderId":55}') },
      handler,
      dlqProducer,
      maxRetries: 3,
      baseDelayMs: 0,
    });

    expect(handler).toHaveBeenCalledTimes(3);
    expect(res.ok).toBe(false);
    expect(res.dlq).toBe(true);
    expect(res.dlqTopic).toBe('order-confirmed.dlq');
    expect(dlqProducer.send).toHaveBeenCalledTimes(1);
    const sentArg = dlqProducer.send.mock.calls[0][0];
    expect(sentArg.topic).toBe('order-confirmed.dlq');
    expect(JSON.parse(sentArg.messages[0].value)).toMatchObject({
      originalTopic: 'order-confirmed',
      attempts: 3,
      error: 'DB temporarily unavailable',
      payload: '{"orderId":55}',
    });
  });
});
