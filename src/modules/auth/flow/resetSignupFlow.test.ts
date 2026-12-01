import { beforeEach, describe, expect, it } from 'vitest'
import { resetSignupFlow } from './resetSignupFlow'
import { clearPackageSelection, getPackageSelection, savePackageSelection } from './packageSelectionStore'
import { clearCustomPlan, getCustomPlan, saveCustomPlan } from './customPlanStore'
import { clearDetailsDraft, getDetailsDraft, saveDetailsDraft } from './detailsDraftStore'
import { getUploadedDocuments, setUploadedDocument } from './documentsDraftStore'
import { getSignupOrder, saveSignupOrder } from './signupOrderStore'
import { getStoredSignupSession } from './signupSession'

describe('resetSignupFlow', () => {
  beforeEach(() => {
    sessionStorage.clear()
    clearPackageSelection()
    clearCustomPlan()
    clearDetailsDraft()
  })

  it('forgets the selection, built plan, details, documents, session and order', () => {
    savePackageSelection({ planId: 'limes130', simOption: 'esim' })
    saveCustomPlan({ airtime: 30, data: 100, sms: 10, voice: 10, whatsapp: 0 })
    saveDetailsDraft({ suburb: 'Pearly Beach' })
    setUploadedDocument('id', new File(['x'], 'id.pdf', { type: 'application/pdf' }))
    sessionStorage.setItem('limes_signup_session', JSON.stringify({ token: 'tok', expiresAt: Date.now() + 3_600_000 }))
    saveSignupOrder({
      orderId: 'order-1',
      planId: 'limes130',
      simType: 'esim',
      planPriceCents: 9900,
      simPriceCents: 2900,
      deliveryFeeCents: 0,
      discountPercent: 0,
      totalCents: 12800,
      priceChanged: false,
    })

    resetSignupFlow()

    expect(getPackageSelection()).toBeNull()
    expect(getCustomPlan()).toBeNull()
    expect(getDetailsDraft()).toEqual({})
    expect(getUploadedDocuments()).toEqual({})
    expect(getStoredSignupSession()).toBeNull()
    expect(getSignupOrder()).toBeNull()
  })
})
