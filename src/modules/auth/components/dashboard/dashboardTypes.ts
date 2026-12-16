import type { Balance } from '../../../../types';

export interface SimCard {
  id: string;
  name: string;
  phoneNumber: string;
  isActive: boolean;
  hasVoiceTopUp: boolean;
  productId?: string;
  // Derived from MsisdnData.packageType (backend) or inferred from productId (fallback).
  packageType?: 'prepaid' | 'contract';
  // Billing subscription status from MsisdnData.hasActiveSubscription.
  // NOT the same as network activation status (simIsActive).
  hasActiveSubscription?: boolean;
  // Ground-truth check for subscription existence. A subscription may exist
  // (subscriptionId set) but hasActiveSubscription can still be false (e.g. past_due).
  subscriptionId?: string | null;
  plan: {
    mobileData: string;
    airtime: string;
    messaging: string;
    phone: string;
  };
  balances?: Balance[];
}

export interface Transaction {
  id: string;
  reference: string;
  amountInCents: number;
  amountInRands: number;
  currency: string;
  status: 'success' | 'pending' | 'failed';
  channel: string;
  cardLast4?: string;
  cardType?: string;
  bank?: string;
  paidAt: string;
  createdAt: string;
  orderId?: string | null;
  productId?: string | null;
}
