import { useId, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import clsx from 'classnames'
import { useAuthState } from '../hooks/useAuthState'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { formatRands } from '../../catalog/services/publicPlans'
import { usePackageSelectionStore, type PaymentMethod } from '../flow/packageSelectionStore'
import { applyQuote, buildCartTotals } from '../flow/cartPricing'
import { getDetailsDraft } from '../flow/detailsDraftStore'
import { CUSTOM_PLAN_ID } from '../flow/customPlanStore'
import { useFlowPlan } from '../flow/useFlowPlan'
import { useCheckoutState } from '../flow/useCheckoutState'
import { claimSignupOrder } from '../flow/signupClaim'
import { PAY_PATH, routeForClaimError } from '../flow/postAuth'
import { DETAILS_PATH } from './DetailsPage'

export const CHECKOUT_PATH = '/checkout'
export const CHECKOUT_BACK_PATH = '/upload-documents'
/** Guests register here. Registration claims the order and goes on to payment (see `postAuthDestination`). */
export const CHECKOUT_NEXT_STEP_PATH = '/register'
/** Apple Pay is not offered; SnapScan is the default for now. */
export const DEFAULT_PAYMENT_METHOD: PaymentMethod = 'snapscan'

const base = import.meta.env.BASE_URL
const planIcon = `${base}images/plan_pink.png`

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'snapscan', label: 'SnapScan' },
  { value: 'eft', label: 'EFT' },
]

function formatShippingAddress(): string | null {
  const { streetAddress, suburb, postCode, country } = getDetailsDraft()
  const parts = [streetAddress, suburb, postCode, country].filter((part): part is string => !!part?.trim())
  return parts.length > 0 ? parts.join(', ') : null
}

/** Reason passed on by a page that sent the customer back here, as `location.state.flowError`. */
function flowErrorFrom(state: unknown): string | null {
  const flowError = (state as { flowError?: unknown } | null)?.flowError
  return typeof flowError === 'string' ? flowError : null
}

export default function CheckoutPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuthState()
  const { selection, save } = usePackageSelectionStore()
  const groupId = useId()
  const planState = useFlowPlan(selection?.planId)
  const isCustomPlan = selection?.planId === CUSTOM_PLAN_ID
  const checkout = useCheckoutState(selection, !!selection && !isCustomPlan)
  const [placingOrder, setPlacingOrder] = useState(false)
  const [orderError, setOrderError] = useState<string | null>(null)

  if (!selection || planState.status === 'missing') {
    return <Navigate to="/subscriptions" replace />
  }
  if (checkout.status === 'redirect') {
    return <Navigate to={checkout.route.path} replace state={checkout.route.state} />
  }

  // A method no longer offered (Apple Pay saved earlier) falls back to the default.
  const paymentMethod = PAYMENT_OPTIONS.some((option) => option.value === selection.paymentMethod)
    ? (selection.paymentMethod as PaymentMethod)
    : DEFAULT_PAYMENT_METHOD
  const flow = planState.status === 'ready' ? planState.flow : null
  const quote = checkout.status === 'ready' ? checkout.quote : null
  const totals = flow && quote ? applyQuote(buildCartTotals(flow.plan, selection.simOption, flow.fees), quote) : null
  const needsDelivery = selection.simOption === 'physical'
  const shippingAddress = needsDelivery ? formatShippingAddress() : null
  const flowError = flowErrorFrom(location.state)
  // The design shows the physical SIM as one line: the card plus its delivery.
  const simLinePriceCents = totals ? totals.sim.priceCents + totals.deliveryCents : 0

  const choosePaymentMethod = (method: PaymentMethod) => save({ ...selection, paymentMethod: method })

  const handleContinue = async () => {
    save({ ...selection, paymentMethod })
    if (!user) {
      navigate(CHECKOUT_NEXT_STEP_PATH)
      return
    }

    // Signed in already: claim the order here, then pay.
    setPlacingOrder(true)
    setOrderError(null)
    try {
      await claimSignupOrder()
      navigate(PAY_PATH)
    } catch (err) {
      const route = routeForClaimError(err, selection.planId)
      if (route.path === CHECKOUT_PATH) {
        setOrderError(route.state?.flowError ?? 'We could not create your order. Please try again.')
      } else {
        navigate(route.path, { state: route.state })
      }
    } finally {
      setPlacingOrder(false)
    }
  }

  const errorBlock = (message: string, retry: () => void) => (
    <div role="alert" className="flex flex-col items-center gap-3 py-24 text-center">
      <p className="font-manrope text-sm text-white">{message}</p>
      <button
        type="button"
        onClick={retry}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D]"
      >
        Try again
      </button>
    </div>
  )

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

        {flowError && (
          <p role="alert" className="font-manrope mt-6 rounded-lg bg-[#302F35] px-4 py-3 text-sm text-white">
            {flowError}
          </p>
        )}

        {isCustomPlan ? (
          <div role="status" className="mt-12 flex flex-col items-center gap-4 rounded-lg bg-[#302F35] p-6 text-center">
            <p className="font-manrope text-base text-white">
              Your own plan can't be checked out yet. Choose one of our subscriptions to continue.
            </p>
            <Link
              to="/subscriptions"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D]"
            >
              Choose a subscription
            </Link>
          </div>
        ) : planState.status === 'error' ? (
          errorBlock("We couldn't load your order. Please try again.", planState.retry)
        ) : checkout.status === 'error' ? (
          errorBlock("We couldn't save your order. Please try again.", checkout.retry)
        ) : !flow || !totals ? (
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
                      <p className="font-manrope text-lg font-semibold text-white">{flow.plan.name}</p>
                      {flow.plan.features.map((feature) => (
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

            {orderError && (
              <p role="alert" className="font-manrope mt-6 text-center text-sm text-white">
                {orderError}
              </p>
            )}

            <div className="mt-10 flex items-center justify-center gap-3">
              <Link
                to={CHECKOUT_BACK_PATH}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#26252C] px-5 font-manrope text-sm font-bold text-white transition-colors hover:bg-[#302F35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
              >
                Back
              </Link>
              <button
                type="button"
                onClick={() => void handleContinue()}
                disabled={placingOrder}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {placingOrder ? 'Placing order…' : 'Continue'}
              </button>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
