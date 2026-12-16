import { apiClient } from '../../../config/api'
import { getAxiosErrorMessage } from '../../../utils/errorMessage'

export interface DynamicService {
  value: number
  definitionCode: 'DATA' | 'VOICE' | 'SMS' | 'WHATSAPP' | 'GPA_CREDIT'
  expiryDate: string
  priceInCents: number
}

export interface InitializeDynamicServicesPaymentRequest {
  msisdn: string
  services: DynamicService[]
}

export interface InitializeDynamicServicesPaymentResponse {
  success: boolean
  data?: {
    access_code: string
    reference: string
    authorization_url: string
  }
  error?: string
}

export const dynamicServicesPaymentService = {
  async initializePayment(
    payload: InitializeDynamicServicesPaymentRequest
  ): Promise<InitializeDynamicServicesPaymentResponse> {
    try {
      const response = await apiClient.post<InitializeDynamicServicesPaymentResponse>(
        '/payment/dynamic-services/initialize',
        payload
      )
      return response.data
    } catch (error: unknown) {
      console.error('[DynamicServicesPayment] Initialize error:', error)
      return {
        success: false,
        error: getAxiosErrorMessage(error, 'Failed to initialize payment')
      }
    }
  },
}
