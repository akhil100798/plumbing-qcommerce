const { acquireDispatchLock, getDispatchLockOwner, releaseDispatchLock } = require('./redisService');

const activeDispatches = new Map(); // jobId -> { timer, wave, candidates, cancelled }

function clearDispatchTimer(jobId) {
    const entry = activeDispatches.get(String(jobId));
    if (entry && entry.timer) {
        clearTimeout(entry.timer);
        entry.timer = null;
    }
}

function cancelDispatch(jobId) {
    const key = String(jobId);
    clearDispatchTimer(key);
    const entry = activeDispatches.get(key);
    if (entry) {
        entry.cancelled = true;
        activeDispatches.delete(key);
    }
}

/**
 * Starts a multi-wave broadcast dispatch with server-side countdown timer.
 * Each wave notifies up to `waveSize` workers. If no worker acquires the atomic
 * Redis SET NX EX lock before `countdownMs` elapses, the next wave is broadcast.
 */
function startWaveDispatch({
    io,
    jobId,
    candidates = [],
    waveSize = 3,
    countdownMs = 20000,
    maxWaves = 2,
    eventName = 'JOB_OFFER',
    roomPrefix = 'plumber_',
    extraPayload = {},
    redisClient,
    onPush,
    onExhausted
}) {
    const key = String(jobId);
    cancelDispatch(key);

    const state = {
        timer: null,
        wave: 0,
        cancelled: false,
        offeredWorkerIds: []
    };
    activeDispatches.set(key, state);

    const runWave = async () => {
        if (state.cancelled) return;

        // Stop if another worker already claimed this job
        const existingOwner = await getDispatchLockOwner(key, redisClient).catch(() => null);
        if (existingOwner) {
            cancelDispatch(key);
            return;
        }

        const startIdx = state.wave * waveSize;
        const batch = candidates.slice(startIdx, startIdx + waveSize);
        if (batch.length === 0 || state.wave >= maxWaves) {
            activeDispatches.delete(key);
            if (typeof onExhausted === 'function') {
                await onExhausted({ jobId: key, wavesTried: state.wave });
            }
            return;
        }

        state.wave += 1;
        const expiresAt = new Date(Date.now() + countdownMs).toISOString();
        const countdownSeconds = Math.max(1, Math.round(countdownMs / 1000));

        for (const candidate of batch) {
            const workerId = String(candidate.workerId ?? candidate.plumberId ?? candidate.partnerId);
            state.offeredWorkerIds.push(workerId);
            const offer = {
                jobId: key,
                wave: state.wave,
                countdownSeconds,
                expiresAt,
                distance: candidate.distance ?? null,
                ...extraPayload
            };
            if (io && typeof io.to === 'function') {
                io.to(`${roomPrefix}${workerId}`).emit(eventName, offer);
            }
            if (typeof onPush === 'function') {
                Promise.resolve(onPush({ workerId, offer })).catch(() => {});
            }
        }

        state.timer = setTimeout(() => {
            runWave().catch(err => console.error(`[DISPATCH] Wave ${state.wave + 1} failed for job ${key}:`, err.message));
        }, countdownMs);
        if (typeof state.timer.unref === 'function') {
            state.timer.unref();
        }
    };

    return runWave().then(() => ({
        jobId: key,
        initialWave: state.wave,
        offeredWorkerIds: [...state.offeredWorkerIds]
    }));
}

/**
 * Atomically claims a job offer using Redis SET NX EX.
 * Exactly one worker wins even under concurrent accept attempts.
 */
async function acceptOffer({ jobId, workerId, ttlSeconds = 300, redisClient }) {
    const key = String(jobId);
    const won = await acquireDispatchLock(key, String(workerId), ttlSeconds, redisClient);
    if (won) {
        cancelDispatch(key);
        return { accepted: true, jobId: key, winnerId: String(workerId) };
    }
    const owner = await getDispatchLockOwner(key, redisClient);
    return {
        accepted: false,
        reason: 'ALREADY_CLAIMED',
        jobId: key,
        winnerId: owner ? String(owner) : null
    };
}

module.exports = {
    startWaveDispatch,
    acceptOffer,
    cancelDispatch,
    releaseDispatchLock,
    activeDispatches
};
