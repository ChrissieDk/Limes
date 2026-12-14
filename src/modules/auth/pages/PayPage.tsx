import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { formatRands } from '../../catalog/services/publicPlans'
import { paymentService } from '../../payment/services/paymentService'
import { getAxiosErrorMessage } from '../../../utils/errorMessage'
import { getSignupOrder, type SignupOrder } from '../flow/signupOrderStore'
import { resetSignupFlow } from '../flow/resetSignupFlow'
import { createSubscriberForOrder, SubscriberCreationError } from '../flow/createSubscriberForOrder'
import { useFlowPlan } from '../flow/useFlowPlan'
import { startSignupOrderPayment } from '../flow/signupOrders'
import { startPlanRenewal } from '../flow/startPlanRenewal'

const SIM_LABEL: Record<SignupOrder['simType'], string> = {
  esim: 'eSIM',
  physical: 'Physical SIM',
  'has-sim': 'SIM already in hand',
}

/** `lineFailed` is final: the payment is being refunded, so paying again is not offered. */
type Phase = 'ready' | 'starting' | 'verifying' | 'creating' | 'failed' | 'lineFailed'

/**
 * Takes payment for a claimed order, then creates the line. The amount is the server's order total.
 * Payment is confirmed with the verify endpoint (the Paystack webhook is the backstop if this page is
 * closed early); the subscriber is created right after, as the dashboard purchase flow does.
 */
export default function PayPage() {
  const navigate = useNavigate()
  const [order] = useState(() => getSignupOrder())
  const planState = useFlowPlan(order?.planId)
  const [phase, setPhase] = useState<Phase>('ready')
  const [message, setMessage] = useState<string | null>(null)
  const [pendingReference, setPendingReference] = useState<string | null>(null)

  // The line already exists (the tab was reloaded before the flow was cleared): nothing is left to pay.
  const lineReady = !!order?.subscriberMsisdn
  useEffect(() => {
    if (!lineReady) return
    resetSignupFlow()
    navigate('/order-received', { replace: true })
  }, [lineReady, navigate])

  if (!order) {
    return <Navigate to="/subscriptions" replace />
  }

  const confirmPayment = async (reference: string) => {
    setPhase('verifying')
    setMessage(null)
    setPendingReference(reference)
    try {
      const result = await paymentService.verifyPayment({ reference, saveCard: true })
      if (!result.success) throw new Error(result.message)
    } catch {
      setPhase('failed')
      setMessage("We couldn't confirm your payment yet. Please try again in a moment.")
      return
    }

    setPhase('creating')
    let msisdn: string
    try {
      msisdn = await createSubscriberForOrder(getSignupOrder() ?? order, reference)
    } catch (err) {
      setPhase('lineFailed')
      setMessage(err instanceof SubscriberCreationError ? err.message : 'We could not set up your line. Please contact support.')
      return
    }
    // The plan renews monthly until cancelled. The line is paid for either way, so a payment that saved no
    // card (SnapScan, EFT) goes on without a renewal.
    await startPlanRenewal(msisdn, planState.status === 'ready' ? planState.flow.plan.items : undefined)
    resetSignupFlow()
    navigate('/order-received', { replace: true })
  }

  const startPayment = async () => {
    setPhase('starting')
    setMessage(null)
    let payment: { accessCode: string; reference: string | null }
    try {
      payment = await startSignupOrderPayment(order.orderId)
    } catch (err) {
      setPhase('failed')
      setMessage(getAxiosErrorMessage(err, "We couldn't start your payment. Please try again."))
      return
    }

    setPhase('ready')
    const popup = new PaystackPop()
    popup.resumeTransaction(payment.accessCode, {
      onSuccess: (transaction) => {
        const reference = String(transaction.reference ?? payment.reference ?? '')
        if (!reference) {
          setPhase('failed')
          setMessage("We couldn't start your payment. Please try again.")
          return
        }
        void confirmPayment(reference)
      },
      onCancel: () => {
        setMessage('Payment was cancelled. You can try again when you are ready.')
      },
    })
  }

  const plan = planState.status === 'ready' ? planState.flow.plan : null
  const simLine = order.simPriceCents + order.deliveryFeeCents
  const busy = phase === 'starting' || phase === 'verifying' || phase === 'creating'

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-900 text-white">
      <Navbar />
      <main className="mx-auto w-full max-w-[490px] px-4 pt-10 pb-16 sm:pt-14">
        <h1 className="font-manrope text-center text-[32px] font-semibold text-white">Payment</h1>
        <p className="font-manrope mt-2 text-center text-base text-white">Pay to start your Limes subscription.</p>

        {order.priceChanged && (
          <p role="status" className="font-manrope mt-6 rounded-lg bg-[#302F35] px-4 py-3 text-sm text-white">
            The price of your order has changed. Your new total is {formatRands(order.totalCents)}.
          </p>
        )}

        <section aria-label="Order summary" className="mt-9 overflow-hidden rounded-lg bg-[#302F35]">
          <ul className="space-y-4 px-4 pt-4 pb-3">
            <li className="flex items-center justify-between gap-3">
              <p className="font-manrope text-base font-semibold text-white">{plan?.name ?? 'Your subscription'}</p>
              <p className="font-manrope text-base font-bold text-white">{formatRands(order.planPriceCents)}</p>
            </li>
            <li className="flex items-center justify-between gap-3">
              <p className="font-manrope text-base text-neutral-400">{SIM_LABEL[order.simType]}</p>
              <p className="font-manrope text-base font-bold text-white">
                {simLine === 0 ? 'FREE' : formatRands(simLine)}
              </p>
            </li>
          </ul>
          <div className="border-t border-white/10 bg-white/[0.03] px-4 py-3">
            {order.discountPercent > 0 && (
              <p className="font-manrope text-xs text-neutral-400">
                Your {order.discountPercent}% discount on 1<sup>st</sup> purchase
              </p>
            )}
            <div className="flex items-center justify-between">
              <p className="font-manrope text-base font-semibold text-white">Total due today</p>
              <p className="font-manrope text-base font-bold text-[#ABFF63]" data-testid="pay-total">
                {formatRands(order.totalCents)}
              </p>
            </div>
            <p className="font-manrope mt-1 text-xs text-neutral-400">Renews monthly until cancelled.</p>
          </div>
        </section>

        {message && (
          <p role="alert" className="font-manrope mt-6 text-center text-sm text-white">
            {message}
          </p>
        )}

        {phase !== 'lineFailed' && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (phase === 'failed' && pendingReference) {
                  void confirmPayment(pendingReference)
                } else {
                  void startPayment()
                }
              }}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-[#ABFF63] px-6 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {phase === 'creating'
                ? 'Setting up your line…'
                : phase === 'verifying'
                  ? 'Confirming payment…'
                  : phase === 'starting'
                    ? 'Starting payment…'
                    : phase === 'failed' && pendingReference
                      ? 'Check payment'
                      : `Pay ${formatRands(order.totalCents)}`}
            </button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
