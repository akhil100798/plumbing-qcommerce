import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
}));

vi.mock('../api/axiosClient', () => ({
  apiClient: { post: mocks.post, get: mocks.get, patch: mocks.patch },
}));

import { ordersService } from './ordersService';

describe('store ordersService.rejectOrder', () => {
  beforeEach(() => vi.clearAllMocks());

  it('posts trimmed { reason } to /store/orders/{id}/reject and maps response', async () => {
    mocks.post.mockResolvedValue({
      status: 200,
      data: { id: 55, status: 'CANCELLED', totalAmount: 420, items: [] },
    });
    const order = await ordersService.rejectOrder(55, '  Out of stock  ');
    expect(mocks.post).toHaveBeenCalledWith('/store/orders/55/reject', {
      reason: 'Out of stock',
    });
    expect(order.id).toBe(55);
    expect(order.status).toBe('CANCELLED');
  });

  it('rejects empty or whitespace-only reason without calling backend', async () => {
    await expect(ordersService.rejectOrder(55, '   ')).rejects.toThrow(/reason is required/i);
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('surfaces backend error message on failure', async () => {
    mocks.post.mockRejectedValue({
      response: { status: 409, data: { message: 'Order cannot be rejected in current status.' } },
    });
    await expect(ordersService.rejectOrder(55, 'Item damaged')).rejects.toThrow(
      'Order cannot be rejected in current status.'
    );
  });
});
