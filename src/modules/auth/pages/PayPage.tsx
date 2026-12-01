import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { z } from 'zod'
import { apiClient } from '../../../config/api'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { formatRands } from '../../catalog/services/publicPlans'
import { paymentService } from '../../payment/services/paymentService'
import { getAxiosErrorMessage } from '../../../utils/errorMessage'
import { getSignupOrder, type SignupOrder } from '../flow/signupOrderStore'
import { resetSignupFlow } from '../flow/resetSignupFlow'
import { useFlowPlan } from '../flow/useFlowPlan'

const paymentInitSchema = z.object({
  success: z.boolean(),
  data: z.object({
    authorization_url: z.string().min(1),
    access_code: z.string().min(1),
    reference: z.string().min(1),
  }),
})

const SIM_LABEL: Record<SignupOrder['simType'], string> = {
  esim: 'eSIM',
  physical: 'Physical SIM',
  'has-sim': 'SIM already in hand',
}

type Phase = 'ready' | 'starting' | 'verifying' | 'failed'

/**
 * Takes payment for a claimed order. The amount is the server's order total. Payment is confirmed
 * with the verify endpoint; the Paystack webhook is the backstop if this page is closed early.
 */
export default function PayPage() {
  const navigate = useNavigate()
  const [order] = useState(() => getSignupOrder())
  const planState = useFlowPlan(order?.planId)
  const [phase, setPhase] = useState<Phase>('ready')
  const [message, setMessage] = useState<string | null>(null)
  const [pendingReference, setPendingReference] = useState<string | null>(null)

  if (!order) {
    return <Navigate to="/subscriptions" replace />
  }

  const confirmPayment = async (reference: string) => {
    setPhase('verifying')
    setMessage(null)
    setPendingReference(reference)
    try {
      const result = await paymentService.verifyPayment({ reference })
      if (!result.success) throw new Error(result.message)
      resetSignupFlow()
      navigate('/order-received', { replace: true })
    } catch {
      setPhase('failed')
      setMessage("We couldn't confirm your payment yet. Please try again in a moment.")
    }
  }

  const startPayment = async () => {
    setPhase('starting')
    setMessage(null)
    let payment: z.infer<typeof paymentInitSchema>['data']
    try {
      const { data } = await apiClient.post<unknown>(`/signup/orders/${order.orderId}/payment`, {})
      const parsed = paymentInitSchema.safeParse(data)
      if (!parsed.success) throw new Error('Unexpected payment response')
      payment = parsed.data.data
    } catch (err) {
      setPhase('failed')
      setMessage(getAxiosErrorMessage(err, "We couldn't start your payment. Please try again."))
      return
    }

    setPhase('ready')
    const popup = new PaystackPop()
    popup.resumeTransaction(payment.access_code, {
      onSuccess: (transaction) => {
        void confirmPayment(String(transaction.reference ?? payment.reference))
      },
      onCancel: () => {
        setMessage('Payment was cancelled. You can try again when you are ready.')
      },
    })
  }

  const plan = planState.status === 'ready' ? planState.flow.plan : null
  const simLine = order.simPriceCents + order.deliveryFeeCents
  const busy = phase === 'starting' || phase === 'verifying'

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
          </div>
        </section>

        {message && (
          <p role="alert" className="font-manrope mt-6 text-center text-sm text-white">
            {message}
          </p>
        )}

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
            {phase === 'verifying'
              ? 'Confirming payment…'
              : phase === 'starting'
                ? 'Starting payment…'
                : phase === 'failed' && pendingReference
                  ? 'Check payment'
                  : `Pay ${formatRands(order.totalCents)}`}
          </button>
        </div>
      </main>
      <Footer />
    </div>
  )
}
