import { useEffect, useId, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import clsx from 'classnames'
import { useAuthState } from '../hooks/useAuthState'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { formatRands, type PublicPlan } from '../../catalog/stubs/publicPlans'
import { getPlanForFlow } from '../flow/planLookup'
import { usePackageSelectionStore, type PaymentMethod } from '../flow/packageSelectionStore'
import { applyQuote, buildCartTotals } from '../flow/cartPricing'
import { getQuoteFor } from '../flow/signupQuoteStore'
import { getDetailsDraft } from '../flow/detailsDraftStore'
import { DETAILS_PATH } from './DetailsPage'
import { ORDER_RECEIVED_PATH } from '../utils/userProvisioning'

export const CHECKOUT_PATH = '/checkout'
export const CHECKOUT_BACK_PATH = '/upload-documents'
/** Placeholder until the post-checkout step (account creation, then payment) is designed. */
export const CHECKOUT_NEXT_STEP_PATH = '/register'
/**
 * Signed-in customers skip details/RICA, so they go back to the cart. They continue to
 * `ORDER_RECEIVED_PATH`, not the dashboard: that only opens once the account has a provisioned SIM.
 */
export const CHECKOUT_BACK_PATH_SIGNED_IN = '/cart'
export const DEFAULT_PAYMENT_METHOD: PaymentMethod = 'apple-pay'

const base = import.meta.env.BASE_URL
const planIcon = `${base}images/plan_pink.png`

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'apple-pay', label: 'Apple Pay' },
  { value: 'snapscan', label: 'SnapScan' },
  { value: 'eft', label: 'EFT' },
]

function formatShippingAddress(): string | null {
  const { streetAddress, suburb, postCode, country } = getDetailsDraft()
  const parts = [streetAddress, suburb, postCode, country].filter((part): part is string => !!part?.trim())
  return parts.length > 0 ? parts.join(', ') : null
}

export default function CheckoutPage() {
  const navigate = useNavigate()
  const { user } = useAuthState()
  const { selection, save } = usePackageSelectionStore()
  const groupId = useId()
  const [plan, setPlan] = useState<PublicPlan | null | undefined>(undefined)
  const planId = selection?.planId

  useEffect(() => {
    if (!planId) return
    let cancelled = false
    getPlanForFlow(planId).then((result) => {
      if (!cancelled) setPlan(result)
    })
    return () => {
      cancelled = true
    }
  }, [planId])

  if (!selection || plan === null) {
    return <Navigate to="/subscriptions" replace />
  }

  const paymentMethod = selection.paymentMethod ?? DEFAULT_PAYMENT_METHOD
  const localTotals = plan ? buildCartTotals(plan, selection.simOption) : null
  // The cart saved the server's quote for this selection (guests only); fall back to local prices without it.
  const quote = user ? null : getQuoteFor(selection)
  const totals = localTotals && quote ? applyQuote(localTotals, quote) : localTotals
  const needsDelivery = selection.simOption === 'physical'
  const shippingAddress = needsDelivery ? formatShippingAddress() : null
  // The design shows the physical SIM as one line: the card plus its delivery.
  const simLinePriceCents = totals ? totals.sim.priceCents + totals.deliveryCents : 0

  const choosePaymentMethod = (method: PaymentMethod) => save({ ...selection, paymentMethod: method })

  const handleContinue = () => {
    save({ ...selection, paymentMethod })
    navigate(user ? ORDER_RECEIVED_PATH : CHECKOUT_NEXT_STEP_PATH)
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-900 text-white">
      <Navbar />
      <main className="mx-auto w-full max-w-[666px] px-4 pt-10 pb-16 sm:pt-14">
        <div className="flex items-center justify-center gap-2 font-manrope text-sm text-neutral-400">
          <span className="size-1.5 rounded-full bg-[#ABFF63]" />
          Subscriptions
        </div>
        <h1 className="font-manrope mt-4 text-center text-[32px] font-bold leading-[1.15] text-white sm:text-[40px]">
          Checkout
        </h1>

        {!plan || !totals ? (
          <div className="flex justify-center py-24" role="status">
            <div className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-white" aria-hidden />
            <span className="sr-only">Loading your order</span>
          </div>
        ) : (
          <>
            <section aria-labelledby={`${groupId}-order`} className="mt-12">
              <h2 id={`${groupId}-order`} className="font-manrope text-lg font-semibold text-white">
                Selected subscription
              </h2>
              <div className="mt-3 overflow-hidden rounded-lg bg-[#302F35]">
                <ul className="space-y-4 px-4 pt-4 pb-4">
                  <li className="flex items-center gap-3">
                    <img src={planIcon} alt="" className="size-9 shrink-0 object-contain" />
                    <div className="min-w-0 flex-1">
                      <p className="font-manrope text-lg font-semibold text-white">{plan.name}</p>
                      {plan.features.map((feature) => (
                        <p key={feature.label} className="font-manrope text-xs font-bold text-neutral-400">
                          {feature.label}
                        </p>
                      ))}
                      <p className="font-manrope text-xs text-neutral-400">Monthly subscription</p>
                    </div>
                    <p className="font-manrope text-lg font-bold text-white">{formatRands(totals.planCents)}</p>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="size-9 shrink-0" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="font-manrope text-lg font-semibold text-white">{totals.sim.title}</p>
                      <p className="font-manrope text-xs text-neutral-400">{totals.sim.description}</p>
                    </div>
                    <p className="font-manrope text-lg font-bold text-white">
                      {simLinePriceCents === 0 ? 'FREE' : formatRands(simLinePriceCents)}
                    </p>
                  </li>
                </ul>
                <div className="border-t border-white/10 bg-white/[0.03] px-4 py-3">
                  {totals.discountPercent > 0 && (
                    <p className="font-manrope text-xs text-neutral-400">
                      Your {totals.discountPercent}% discount on 1<sup>st</sup> purchase
                    </p>
                  )}
                  <div className="flex items-center justify-between">
                    <p className="font-manrope text-lg font-semibold text-white">Total</p>
                    <p className="font-manrope text-lg font-bold text-[#ABFF63]" data-testid="order-total">
                      {formatRands(totals.dueTodayCents)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-between rounded-lg bg-[#302F35] px-4 py-3.5">
                <p className="font-manrope text-lg font-semibold text-white">Your monthly total</p>
                <p className="font-manrope text-lg font-bold text-[#ABFF63]" data-testid="monthly-total">
                  {formatRands(totals.monthlyCents)}
                </p>
              </div>
            </section>

            {needsDelivery && (
              <section aria-labelledby={`${groupId}-shipping`} className="mt-12">
                <h2 id={`${groupId}-shipping`} className="font-manrope text-lg font-semibold text-white">
                  Shipping address
                </h2>
                <div className="mt-3 flex items-center justify-between gap-4 rounded-lg bg-[#302F35] px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="font-manrope text-lg font-semibold text-white">Default Address</p>
                    <p className="font-manrope text-sm break-words text-neutral-400">
                      {shippingAddress ?? 'No address yet. Add your delivery address.'}
                    </p>
                  </div>
                  <Link
                    to={DETAILS_PATH}
                    aria-label="Edit shipping address"
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-white px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
                  >
                    Edit
                  </Link>
                </div>
              </section>
            )}

            <section className="mt-12">
              <h2 id={`${groupId}-pay`} className="font-manrope text-lg font-semibold text-white">
                Pay with
              </h2>
              <div role="radiogroup" aria-labelledby={`${groupId}-pay`} className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                {PAYMENT_OPTIONS.map((option) => {
                  const selected = paymentMethod === option.value
                  return (
                    <label
                      key={option.value}
                      className={clsx(
                        'flex h-[52px] cursor-pointer items-center rounded-lg bg-[#302F35] px-4 font-manrope text-lg font-semibold text-white transition-colors focus-within:ring-2 focus-within:ring-[#ABFF63]',
                        selected ? 'ring-2 ring-white' : 'ring-1 ring-transparent hover:ring-white/20',
                      )}
                    >
                      <input
                        type="radio"
                        name={`${groupId}-method`}
                        value={option.value}
                        checked={selected}
                        onChange={() => choosePaymentMethod(option.value)}
                        className="sr-only"
                      />
                      {option.label}
                    </label>
                  )
                })}
              </div>
            </section>

            <div className="mt-10 flex items-center justify-center gap-3">
              <Link
                to={user ? CHECKOUT_BACK_PATH_SIGNED_IN : CHECKOUT_BACK_PATH}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#26252C] px-5 font-manrope text-sm font-bold text-white transition-colors hover:bg-[#302F35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
              >
                Back
              </Link>
              <button
                type="button"
                onClick={handleContinue}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Continue
              </button>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
