import { apiClient } from '../api/axiosClient';
import { ENDPOINTS } from '../api/endpoints';
import { canUseDevMockFallbacks, createBackendUnavailableError, warnUsingDevMockFallback } from '../mockPolicy';
import { ActiveJob, JobOffer } from '../../types';
import { MOCK_ACTIVE_JOB, MOCK_JOB_OFFER } from '../mocks/mockData';

const serviceLocation = (order: any) => {
  const address = [order.addressLine1, order.addressLine2, order.landmark, order.city, order.postalCode].filter(Boolean).join(', ');
  if (address) return address;
  if (order.customerLatitude != null && order.customerLongitude != null) {
    return `Lat ${Number(order.customerLatitude).toFixed(4)}, Lng ${Number(order.customerLongitude).toFixed(4)}`;
  }
  return 'Address unavailable';
};

const parseServiceOrderId = (jobId: string): number => {
  const digits = String(jobId || '').match(/\d+/)?.[0];
  const orderId = digits ? Number(digits) : NaN;
  if (!Number.isFinite(orderId) || orderId <= 0) {
    throw new Error(`Invalid service order id: ${jobId}`);
  }
  return orderId;
};

const mapServiceOrderToOffer = (order: any): JobOffer => ({
  jobId: String(order.id),
  customerId: String(order.customer?.id || order.customerId || ''),
  customerName: order.customer?.fullName || order.customerName,
  location: serviceLocation(order),
  latitude: order.customerLatitude ?? order.latitude ?? null,
  longitude: order.customerLongitude ?? order.longitude ?? null,
  estimatedEarnings: null,
  issueDescription: order.description,
  category: order.issueCategory || order.requestType,
});

const mapServiceOrderToActiveJob = (order: any, status?: ActiveJob['status']): ActiveJob => {
  let mappedStatus: ActiveJob['status'] = status || 'accepted';
  if (!status) {
    if (order.status === 'ACCEPTED') {
      mappedStatus = order.arrivedAt != null ? 'reached' : 'accepted';
    } else if (order.status === 'IN_PROGRESS' || order.status === 'COMBINED_ORDER') {
      mappedStatus = 'started';
    } else if (order.status === 'COMPLETED' || order.status === 'COD_PENDING' || order.status === 'PAID') {
      mappedStatus = 'completed';
    }
  } else if (status === 'accepted' && order.arrivedAt != null) {
    mappedStatus = 'reached';
  }

  return {
    jobId: String(order.id),
    customer: {
      id: String(order.customer?.id || order.customerId || ''),
      fullName: order.customer?.fullName || order.customerName || null,
      phone: order.customer?.phone || order.customerPhone || null,
      rating: order.customer?.rating ?? order.customerRating ?? null,
    },
    status: mappedStatus,
    rawStatus: order.status || mappedStatus,
    address: serviceLocation(order),
    latitude: order.customerLatitude ?? order.latitude ?? null,
    longitude: order.customerLongitude ?? order.longitude ?? null,
    customerNote: order.description,
    estimatedEarnings: null,
    partsCharge: null,
    timeline: {
      accepted: order.acceptedAt,
      reached: order.arrivedAt,
      started: order.startedAt,
      completed: order.completedAt,
    },
  };
};

export const jobService = {
  fetchIncomingJobs: async (): Promise<JobOffer[]> => {
    try {
      const response = await apiClient.get<any[]>(ENDPOINTS.ORDERS.OFFERS);
      return (response.data || []).map(mapServiceOrderToOffer);
    } catch (error) {
      if (canUseDevMockFallbacks()) {
        warnUsingDevMockFallback('Fetch incoming jobs', error);
        return [MOCK_JOB_OFFER];
      }
      throw createBackendUnavailableError('Fetch incoming jobs', error);
    }
  },

  acceptJob: async (jobId: string): Promise<ActiveJob> => {
    try {
      const cleanId = parseServiceOrderId(jobId);
      const response = await apiClient.patch<any>(ENDPOINTS.ORDERS.ACCEPT(cleanId));
      return mapServiceOrderToActiveJob(response.data, 'accepted');
    } catch (error: any) {
      if (canUseDevMockFallbacks()) {
        warnUsingDevMockFallback('Accept job', error);
        return { ...MOCK_ACTIVE_JOB, jobId: String(jobId || 'JOB-1024'), status: 'accepted' };
      }
      if (error?.response?.status === 409) throw new Error('This job was accepted by another plumber.');
      if (error?.response?.status === 401 || error?.response?.status === 403) throw new Error('You are not eligible to accept this job.');
      throw createBackendUnavailableError('Accept plumber job', error);
    }
  },

  rejectJob: async (jobId: string): Promise<void> => {
    try {
      const cleanId = parseServiceOrderId(jobId);
      await apiClient.patch<any>(ENDPOINTS.ORDERS.REJECT(cleanId));
    } catch (error: any) {
      if (canUseDevMockFallbacks()) {
        warnUsingDevMockFallback('Decline job', error);
        return;
      }
      if (error?.response?.status === 409) throw new Error('This job is no longer available.');
      if (error?.response?.status === 401 || error?.response?.status === 403) throw new Error('You are not eligible to decline this job.');
      throw createBackendUnavailableError('Decline plumber job', error);
    }
  },

  startNavigation: async (jobId: string): Promise<void> => {
    try {
      const cleanId = parseServiceOrderId(jobId);
      await apiClient.patch<any>(`/orders/${cleanId}/start-navigation`);
    } catch (error) {
      if (canUseDevMockFallbacks()) return;
      throw createBackendUnavailableError('Start navigation', error);
    }
  },

  markArrived: async (jobId: string): Promise<void> => {
    try {
      const cleanId = parseServiceOrderId(jobId);
      await apiClient.patch<any>(ENDPOINTS.ORDERS.ARRIVE(cleanId));
    } catch (error) {
      if (canUseDevMockFallbacks()) return;
      throw createBackendUnavailableError('Mark arrived', error);
    }
  },

  startWork: async (jobId: string): Promise<ActiveJob> => {
    try {
      const cleanId = parseServiceOrderId(jobId);
      const response = await apiClient.patch<any>(ENDPOINTS.ORDERS.START(cleanId));
      return mapServiceOrderToActiveJob(response.data, 'started');
    } catch (error) {
      if (canUseDevMockFallbacks()) {
        warnUsingDevMockFallback('Start work', error);
        return { ...MOCK_ACTIVE_JOB, jobId: String(jobId || 'JOB-1024'), status: 'started' };
      }
      throw createBackendUnavailableError('Start plumber job', error);
    }
  },

  completeJob: async (jobId: string, partsCharge?: number): Promise<ActiveJob> => {
    try {
      const cleanId = parseServiceOrderId(jobId);
      const response = await apiClient.patch<any>(
        `${ENDPOINTS.ORDERS.COMPLETE(cleanId)}?partsCharge=${partsCharge || 0}`
      );
      return mapServiceOrderToActiveJob(response.data, 'completed');
    } catch (error) {
      if (canUseDevMockFallbacks()) {
        warnUsingDevMockFallback('Complete job', error);
        return { ...MOCK_ACTIVE_JOB, jobId: String(jobId || 'JOB-1024'), status: 'completed' };
      }
      throw createBackendUnavailableError('Complete plumber job', error);
    }
  },

  fetchActiveJob: async (): Promise<ActiveJob | null> => {
    try {
      const response = await apiClient.get<any[]>(ENDPOINTS.ORDERS.PLUMBER_ASSIGNED);
      const orders = response.data || [];
      const sortedOrders = [...orders].sort((a, b) => Number(b.id) - Number(a.id));
      const activeOrder = sortedOrders.find(
        (order) =>
          order.status === 'ACCEPTED' ||
          order.status === 'IN_PROGRESS' ||
          order.status === 'COMBINED_ORDER' ||
          order.status === 'MATERIALS_REQUIRED' ||
          order.status === 'WAITING_FOR_STORE' ||
          order.status === 'READY_FOR_PRODUCT_PICKUP' ||
          order.status === 'PLUMBER_COLLECTING_PRODUCTS' ||
          order.status === 'PRODUCTS_COLLECTED' ||
          order.status === 'RETURNING_TO_CUSTOMER' ||
          order.status === 'WORK_RESUMED' ||
          order.status === 'COMPLETED' ||
          order.status === 'COD_PENDING'
      );
      if (!activeOrder) return null;
      return mapServiceOrderToActiveJob(activeOrder);
    } catch (error) {
      if (canUseDevMockFallbacks()) {
        return MOCK_ACTIVE_JOB;
      }
      throw createBackendUnavailableError('Fetch active job', error);
    }
  },

  fetchJobById: async (jobId: string): Promise<ActiveJob> => {
    try {
      const cleanId = parseServiceOrderId(jobId);
      const response = await apiClient.get<any>(ENDPOINTS.ORDERS.GET_BY_ID(cleanId));
      return mapServiceOrderToActiveJob(response.data);
    } catch (error) {
      if (canUseDevMockFallbacks()) {
        return { ...MOCK_ACTIVE_JOB, jobId: String(jobId || 'JOB-1024') };
      }
      throw createBackendUnavailableError('Fetch job by ID', error);
    }
  },

  markCodCollected: async (orderId: number, notes?: string): Promise<any> => {
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      throw new Error(`Invalid service order id: ${orderId}`);
    }
    try {
      const response = await apiClient.post<any>(`/plumber/orders/${orderId}/cod-collected`, {
        notes: notes?.trim() || undefined,
      });
      return response.data;
    } catch (error: any) {
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message || error?.response?.data?.error;
      if (status === 409) {
        throw new Error(serverMsg || 'COD cash collection was already confirmed for this order.');
      }
      if (status === 403 || status === 401) {
        throw new Error(serverMsg || 'Only the assigned service partner can confirm COD cash collection.');
      }
      throw new Error(serverMsg || error?.message || 'Failed to confirm COD cash collection.');
    }
  },
};
