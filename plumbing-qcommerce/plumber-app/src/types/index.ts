export interface PlumberProfile {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  rating: number | null;
  ratingsCount: number;
  plumberId: string;
  availability: boolean;
}

export interface CustomerInfo {
  id: string;
  fullName: string;
  phone: string;
  rating: number | null;
}

export interface JobOffer {
  jobId: string;
  customerId: string;
  customerName?: string;
  customerRating?: number;
  distance?: number;
  location?: string;
  latitude?: number;
  longitude?: number;
  estimatedEarnings?: number | null;
  issueDescription?: string;
  category?: string;
}

export interface ActiveJob {
  jobId: string;
  customer: CustomerInfo;
  status: 'assigned' | 'accepted' | 'started' | 'completed' | 'reached' | 'on_the_way';
  rawStatus?: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  customerNote?: string;
  issueDescription?: string;
  estimatedEarnings?: number | null;
  partsCharge?: number | null;
  timeline: {
    assigned?: string;
    accepted?: string;
    on_the_way?: string;
    reached?: string;
    started?: string;
    completed?: string;
  };
}

export interface MaterialItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  availableQuantity?: number;
}

export interface MaterialRequest {
  id: number;
  serviceOrderId: string;
  storeName: string;
  distance: number;
  items: MaterialItem[];
  totalAmount: number;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'DELIVERING' | 'DELIVERED';
  paymentStatus: 'PAID' | 'UNPAID';
  eta?: string;
}

export interface WalletInfo {
  balance: number;
  todayEarnings: number;
  weeklyEarnings: number;
  completedJobsCount: number;
  commissionBreakdown: {
    serviceCommission: number;
    materialCommission: number;
    tips: number;
  };
}

export interface Transaction {
  id: string;
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  description: string;
  createdAt: string;
  referenceId?: string;
}

export interface Store {
  id: number;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}
