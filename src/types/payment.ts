// Transaction initialization request/response (UNIFIED ENDPOINT)
// Frontend provides amount in CENTS for ALL payment types
export interface InitializeTransactionRequest {
  productId: string        // REQUIRED - Product ID to purchase
  msisdn: string | null    // OPTIONAL - Can be null for payment-first flow (MSISDN allocated after payment)
  amount: number           // REQUIRED - Price in CENTS (e.g., 15000 = R150.00)
}

export interface InitializeTransactionResponse {
  success: boolean
  message: string
  data?: {
    authorization_url: string
    access_code: string
    reference: string
  }
  error?: string
}

// Dynamic Services Payment Initialization (for contract plans)
export interface DynamicServicePaymentItem {
  value: number           // The value/amount of the service (e.g., 1073741824 for bytes, 20 for minutes)
  definitionCode: 'DATA' | 'VOICE' | 'SMS' | 'WHATSAPP' | 'GPA_CREDIT' | 'PACKAGE'  // Service type (PACKAGE = backend expands based on productId)
  expiryDate: string      // ISO format date: "2026-07-30"
  priceInCents: number    // Price in cents (e.g., 5000 = R50)
}

export interface InitializeDynamicServicesPaymentRequest {
  msisdn: string | null  // Nullable - backend allocates MSISDN if null
  services: DynamicServicePaymentItem[]
  shippingCostInCents?: number  // Optional: SIM delivery shipping cost (R65 = 6500 cents)
}

export interface InitializeDynamicServicesPaymentResponse {
  success: boolean
  message: string
  data?: {
    authorization_url: string
    access_code: string
    reference: string
  }
  error?: string
}

// Dynamic Services Recurring Subscription (for contract monthly plans)
export interface CreateDynamicServicesRecurringRequest {
  msisdn: string
  paymentMethodId: string  // UUID of saved card
  services: DynamicServicePaymentItem[]
}

export interface CreateDynamicServicesRecurringResponse {
  success: boolean
  message: string
  subscription?: {
    subscriptionId: string
    status: string
    nextPaymentDate: string
  }
  error?: string
}

// Payment verification request/response
export interface VerifyPaymentRequest {
  reference: string
  saveCard?: boolean  // Required TRUE for subscriptions, optional for once-off
}

export interface VerifyPaymentResponse {
  success: boolean
  message: string
  cardSaved?: boolean
  paymentMethodId?: string  // Returned when saveCard=true, needed for subscriptions
  transaction?: {
    id: number
    status: string
    reference: string
    amount: number
    currency: string
    paid_at: string
    channel: string
    authorization?: {
      authorization_code: string
      card_type: string
      last4: string
      bank: string
      reusable: boolean
    }
    customer?: {
      email: string
      customer_code: string
    }
  }
  error?: string
}

// Saved Card Types
export interface SavedCard {
  id: string
  cardType: string
  last4: string
  expMonth: string
  expYear: string
  bank: string
  brand: string
  isDefault: boolean
}

// Charge Saved Card
export interface ChargeCardRequest {
  paymentMethodId: string
  amount: number
  productId?: string          // Optional - bundle product ID (top-ups)
  msisdn?: string             // Optional - ACTUAL SIM number
  metadata?: {
    productId?: string         // Backward-compatible nested form
    msisdn?: string            // Backward-compatible nested form
    planProductId?: string     // Optional - actual plan/bundle product ID
    productName?: string
    packageType?: 'contract' | 'prepaid'
    simStatus?: 'has-sim' | 'needs-sim'
  }
}

export interface ChargeCardResponse {
  success: boolean
  message: string
  transaction?: {
    id: number
    status: string
    reference: string
    amount: number
    currency: string
    paid_at: string
    channel: string
    authorization: {
      authorization_code: string
      card_type: string
      last4: string
    }
  }
  error?: string
}

// Subscription Types
export interface SubscriptionDetails {
  id: string
  paystackSubscriptionCode: string
  paystackPlanCode: string
  status: string
  nextPaymentDate: string
  amountInRands: number
  currency: string
  createdAt: string
  cancelledAt: string | null
}

export interface CancelSubscriptionRequest {
  subscriptionCode: string
  msisdn: string
  productId: string
}

export interface CancelSubscriptionResponse {
  success: boolean
  message: string
}

// Get All Subscriptions (NEW - GET /api/payment/paystack/subscriptions)
export interface Subscription {
  id: string
  paystackSubscriptionCode: string
  paystackPlanCode: string
  status: 'active' | 'cancelled' | 'past_due'
  nextPaymentDate: string
  amountInRands: number
  amountInCents: number
  currency: string
  createdAt: string
  cancelledAt: string | null
  productId: string
  msisdn: string
  hasDynamicServices: boolean
  isActive: boolean
}

export interface GetSubscriptionsResponse {
  count: number
  subscriptions: Subscription[]
}

// Combo Bundle Recurring Subscription (NEW - POST /api/payment/combo-bundle/recurring)
export interface ComboSubscriptionRequest {
  productId: string
  msisdn: string
  paymentMethodId: string
  amount: number  // In cents (e.g., 15000 = R150.00)
}

export interface ComboSubscriptionResponse {
  success: boolean
  message: string
  subscription: {
    id: string
    paystackSubscriptionCode: string
    paystackPlanCode: string
    status: string
    nextPaymentDate: string
    amountInRands: number
    currency: string
  }
}

// Link Transaction to Order
export interface LinkTransactionToOrderRequest {
  transactionReference: string
  orderId: string
}

export interface LinkTransactionToOrderResponse {
  success: boolean
  message: string
}

// Link Transaction to Services
export interface LinkTransactionToServicesRequest {
  transactionReference: string
  serviceIds: string[]
}

export interface LinkTransactionToServicesResponse {
  success: boolean
  message: string
}

// Refund Types
export interface RefundRequest {
  transactionReference: string
  amountInCents?: number | null  // null = full refund
  reason: string
}
