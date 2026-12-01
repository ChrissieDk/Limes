import { clearDetailsDraft } from './detailsDraftStore'
import { clearCustomPlan } from './customPlanStore'
import { clearSignupOrder } from './signupOrderStore'
import { clearSignupSession } from './signupSession'
import { clearPackageSelection } from './packageSelectionStore'
import { clearUploadedDocuments } from './documentsDraftStore'

/**
 * Forgets everything the pre-login purchase left in this tab. Called once a payment is confirmed,
 * and by an explicit "start over". The server session is not touched here: a claimed session is
 * already deleted by the server, and an unclaimed one is removed by `discardSignupSession`.
 */
export function resetSignupFlow(): void {
  clearPackageSelection()
  clearCustomPlan()
  clearDetailsDraft()
  clearUploadedDocuments()
  clearSignupSession()
  clearSignupOrder()
}
