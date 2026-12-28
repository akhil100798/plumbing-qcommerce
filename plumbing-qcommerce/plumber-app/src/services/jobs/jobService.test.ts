import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  patch: vi.fn(),
  post: vi.fn(),
}));

vi.mock('../api/axiosClient', () => ({
  apiClient: { patch: mocks.patch, post: mocks.post },
}));

import { jobService } from './jobService';

describe('plumber accept contract', () => {
  beforeEach(() => vi.clearAllMocks());

  it('maps a successful accept response without inventing customer data', async () => {
    mocks.patch.mockResolvedValue({ status: 200, data: { id: 13, status: 'ACCEPTED' } });
    const job = await jobService.acceptJob('13');
    expect(job.jobId).toBe('13');
    expect(job.customer.fullName).toBeNull();
    expect(job.customer.rating).toBeNull();
    expect(job.latitude).toBeNull();
    expect(job.longitude).toBeNull();
    expect(job.estimatedEarnings).toBeNull();
  });

  it('preserves a 409 as an accepted-by-another-plumber conflict', async () => {
    mocks.patch.mockRejectedValue({ response: { status: 409 } });
    await expect(jobService.acceptJob('13')).rejects.toThrow('This job was accepted by another plumber.');
  });

  it('uses explicit eligibility messaging for 401/403', async () => {
    mocks.patch.mockRejectedValue({ response: { status: 403 } });
    await expect(jobService.acceptJob('13')).rejects.toThrow('You are not eligible to accept this job.');
  });

  it('classifies network and server errors as unavailable', async () => {
    mocks.patch.mockRejectedValue({ response: { status: 503 } });
    await expect(jobService.acceptJob('13')).rejects.toThrow(/unavailable/i);
  });
});

describe('plumber decline contract', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls the real reject endpoint once', async () => {
    mocks.patch.mockResolvedValue({ status: 200 });
    await jobService.rejectJob('13');
    expect(mocks.patch).toHaveBeenCalledOnce();
    expect(mocks.patch).toHaveBeenCalledWith('/orders/13/reject');
  });

  it('keeps conflict and auth failures distinguishable', async () => {
    mocks.patch.mockRejectedValue({ response: { status: 409 } });
    await expect(jobService.rejectJob('13')).rejects.toThrow('no longer available');
    mocks.patch.mockRejectedValue({ response: { status: 403 } });
    await expect(jobService.rejectJob('13')).rejects.toThrow('not eligible');
  });
});

describe('plumber COD cash collection contract', () => {
  beforeEach(() => vi.clearAllMocks());

  it('posts to /plumber/orders/{id}/cod-collected and returns ledger entry on 200', async () => {
    const ledger = { id: 1, serviceOrderId: 13, status: 'COLLECTED_BY_PARTNER', amountGross: 650 };
    mocks.post.mockResolvedValue({ status: 200, data: ledger });
    const res = await jobService.markCodCollected(13, '  cash received  ');
    expect(mocks.post).toHaveBeenCalledWith('/plumber/orders/13/cod-collected', {
      notes: 'cash received',
    });
    expect(res).toEqual(ledger);
  });

  it('maps 409 conflict to duplicate-collection error message', async () => {
    mocks.post.mockRejectedValue({ response: { status: 409 } });
    await expect(jobService.markCodCollected(13)).rejects.toThrow(/already confirmed/i);
  });

  it('maps 403 to owning-partner authorization error', async () => {
    mocks.post.mockRejectedValue({ response: { status: 403 } });
    await expect(jobService.markCodCollected(13)).rejects.toThrow(/assigned service partner/i);
  });

  it('maps 401 to owning-partner authorization error', async () => {
    mocks.post.mockRejectedValue({ response: { status: 401 } });
    await expect(jobService.markCodCollected(13)).rejects.toThrow(/assigned service partner/i);
  });

  it('omits notes when undefined or whitespace-only', async () => {
    mocks.post.mockResolvedValue({ status: 200, data: { id: 2, status: 'COLLECTED_BY_PARTNER' } });
    await jobService.markCodCollected(13);
    expect(mocks.post).toHaveBeenLastCalledWith('/plumber/orders/13/cod-collected', {
      notes: undefined,
    });
    await jobService.markCodCollected(13, '   ');
    expect(mocks.post).toHaveBeenLastCalledWith('/plumber/orders/13/cod-collected', {
      notes: undefined,
    });
  });

  it('surfaces network error cleanly without faking success', async () => {
    mocks.post.mockRejectedValue(new Error('Network Error'));
    await expect(jobService.markCodCollected(13)).rejects.toThrow('Network Error');
  });

  it('rejects zero and negative order IDs without issuing an HTTP request', async () => {
    await expect(jobService.markCodCollected(0)).rejects.toThrow(/Invalid service order id/i);
    await expect(jobService.markCodCollected(-5)).rejects.toThrow(/Invalid service order id/i);
    expect(mocks.post).not.toHaveBeenCalled();
  });
});
