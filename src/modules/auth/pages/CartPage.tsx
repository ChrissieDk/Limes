import { Link, Navigate, useNavigate } from 'react-router'
import { Pencil } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { configurePathForPlan, formatRands } from '../../catalog/services/publicPlans'
import { CUSTOM_PLAN_BUILDER_PATH, CUSTOM_PLAN_ID } from '../flow/customPlanStore'
import { usePackageSelectionStore } from '../flow/packageSelectionStore'
import { buildCartTotals } from '../flow/cartPricing'
import { useFlowPlan } from '../flow/useFlowPlan'

export const CART_NEXT_STEP_PATH = '/your-details'

const base = import.meta.env.BASE_URL
const planIcon = `${base}images/plan_pink.png`

function EditLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      aria-label={label}
      className="inline-flex size-7 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
    >
      <Pencil className="size-4" aria-hidden />
    </Link>
  )
}

/**
 * Shows a local estimate from the catalogue fees. The server quote is taken when the details
 * are saved, because the draft needs the delivery address.
 */
export default function CartPage() {
  const navigate = useNavigate()
  const { selection } = usePackageSelectionStore()
  const planState = useFlowPlan(selection?.planId)

  if (!selection || planState.status === 'missing') {
    return <Navigate to="/subscriptions" replace />
  }

  const flow = planState.status === 'ready' ? planState.flow : null
  const totals = flow ? buildCartTotals(flow.plan, selection.simOption, flow.fees) : null
  const configurePath = configurePathForPlan(selection.planId)

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-900 text-white">
      <Navbar />
      <main className="mx-auto w-full max-w-[490px] px-4 pt-10 pb-16 sm:pt-14">
        <h1 className="font-manrope text-center text-[32px] font-semibold text-white">Your cart</h1>
        <p className="font-manrope mt-2 text-center text-base text-white">
          Review your items and get ready for checkout!
        </p>

        {planState.status === 'error' ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-24 text-center">
            <p className="font-manrope text-sm text-white">We couldn't load your cart. Please try again.</p>
            <button
              type="button"
              onClick={planState.retry}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D]"
            >
              Try again
            </button>
          </div>
        ) : !flow || !totals ? (
          <div className="flex justify-center py-24" role="status">
            <div className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-white" aria-hidden />
            <span className="sr-only">Loading your cart</span>
          </div>
        ) : (
          <>
            <section aria-label="Cart items" className="mt-9 overflow-hidden rounded-lg bg-[#302F35]">
              <ul className="space-y-4 px-4 pt-4 pb-3">
                <li className="flex items-center gap-3">
                  <img src={planIcon} alt="" className="size-9 shrink-0 object-contain" />
                  <div className="min-w-0 flex-1">
                    <p className="font-manrope text-base font-semibold text-white">{flow.plan.name}</p>
                    {flow.plan.features.map((feature) => (
                      <p key={feature.label} className="font-manrope text-xs font-bold text-neutral-400">
                        {feature.label}
                      </p>
                    ))}
                    <p className="font-manrope text-xs text-neutral-400">Monthly subscription</p>
                  </div>
                  <p className="font-manrope text-base font-bold text-white">{formatRands(totals.planCents)}</p>
                  <EditLink
                    to={flow.plan.id === CUSTOM_PLAN_ID ? CUSTOM_PLAN_BUILDER_PATH : '/subscriptions'}
                    label={`Change plan (currently ${flow.plan.name})`}
                  />
                </li>

                <li className="flex items-center gap-3">
                  <span className="size-9 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="font-manrope text-base font-semibold text-white">{totals.sim.title}</p>
                    <p className="font-manrope text-xs text-neutral-400">{totals.sim.description}</p>
                  </div>
                  <p className="font-manrope text-base font-bold text-white">
                    {totals.sim.priceCents === 0 ? 'FREE' : formatRands(totals.sim.priceCents)}
                  </p>
                  <EditLink to={configurePath} label="Change SIM option" />
                </li>
              </ul>

              {selection.simOption === 'physical' && (
                <div className="flex items-center justify-between px-4 pb-4">
                  <p className="font-manrope text-xs text-white">SIM delivery</p>
                  <p className="font-manrope mr-10 text-base font-bold text-white">
                    {formatRands(flow.fees.deliveryFeeCents)}
                  </p>
                </div>
              )}

              <div className="border-t border-white/10 bg-white/[0.03] px-4 py-3">
                {totals.discountPercent > 0 && (
                  <p className="font-manrope text-xs text-neutral-400">
                    Your {totals.discountPercent}% discount on 1<sup>st</sup> purchase
                  </p>
                )}
                <div className="flex items-center justify-between">
                  <p className="font-manrope text-base font-semibold text-white">Total due today</p>
                  <p className="font-manrope mr-3 text-base font-bold text-[#ABFF63]" data-testid="due-today">
                    {formatRands(totals.dueTodayCents)}
                  </p>
                </div>
              </div>
            </section>

            <section
              aria-label="Monthly total"
              className="mt-4 flex items-center justify-between rounded-lg bg-[#302F35] px-4 py-3"
            >
              <p className="font-manrope text-base font-semibold text-white">Your monthly total</p>
              <p className="font-manrope mr-3 text-base font-bold text-[#ABFF63]" data-testid="monthly-total">
                {formatRands(totals.monthlyCents)}
              </p>
            </section>

            <div className="mt-8 flex items-center justify-center gap-3">
              <Link
                to={configurePath}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#26252C] px-5 font-manrope text-sm font-bold text-white transition-colors hover:bg-[#302F35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
              >
                Back
              </Link>
              <button
                type="button"
                onClick={() => navigate(CART_NEXT_STEP_PATH)}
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
