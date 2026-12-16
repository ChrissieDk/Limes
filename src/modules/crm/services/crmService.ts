import { apiClient } from '../../../config/api'
import type {
  CreateAccountCustomerRequest,
  CreateAccountCustomerResponse,
  GetAccountCustomerResponse,
  UpdateCustomerRequest,
} from '../../../types'

export const crmService = {
  async createAccountCustomer(payload: CreateAccountCustomerRequest): Promise<CreateAccountCustomerResponse> {
    const response = await apiClient.post('/crm/store/account/customer', payload)
    return response.data
  },

  async getAccountCustomer(): Promise<GetAccountCustomerResponse> {
    const response = await apiClient.get('/crm/account/customer')
    return response.data
  },

  async updateCustomer(payload: UpdateCustomerRequest): Promise<void> {
    await apiClient.patch('/crm/update/customer', payload)
  },
}
