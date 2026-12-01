import { useId, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { CircleCheck, CreditCard, Smartphone } from 'lucide-react'
import clsx from 'classnames'
import PlanBadge from '../components/PlanBadge'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import TextField from '../components/TextField'
import { formatRands, type PublicPlan, type PublicPlanFees } from '../../catalog/services/publicPlans'
import { useFlowPlan } from '../flow/useFlowPlan'
import { checkSimPublic, isValidIccidFormat, normalizeIccid } from '../../inventory/stubs/publicSimCheck'
import AddToCartSheet from '../components/AddToCartSheet'
import EsimCompatibilitySheet from '../components/EsimCompatibilitySheet'
import { usePackageSelectionStore, type PackageSelection, type SimOption } from '../flow/packageSelectionStore'

export const CART_PATH = '/cart'

const featureIcon = `${import.meta.env.BASE_URL}images/plan_pink.png`

const ICCID_FORMAT_ERROR = 'Enter the 19 or 20 digit number printed on the back of your SIM card.'

type OptionConfig = {
  value: SimOption
  title: string
  description: string
  price: string
  icon: typeof Smartphone
}

/** Prices follow the server quote rule: a SIM fee for eSIM and physical, delivery for physical only. */
function optionsFor(fees: PublicPlanFees): OptionConfig[] {
  return [
    {
      value: 'esim',
      title: 'I want a Limes eSIM',
      description: 'Activate Limes on your eSIM-enabled phone.',
      price: formatRands(fees.simPriceCents),
      icon: Smartphone,
    },
    {
      value: 'physical',
      title: 'I want a physical Limes SIM',
      description: 'Physical SIM will be delivered to you.',
      price: formatRands(fees.simPriceCents + fees.deliveryFeeCents),
      icon: CreditCard,
    },
    {
      value: 'has-sim',
      title: 'I already have a physical Limes SIM',
      description: 'Limes SIM card already in hand.',
      price: 'FREE',
      icon: CircleCheck,
    },
  ]
}

function PlanSummary({ plan }: { plan: PublicPlan }) {
  return (
    <section
      aria-label="Your selected plan"
      className="rounded-lg border border-pink-300 bg-[#302F35] p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-manrope text-sm font-semibold text-white">The Lime you picked</p>
        {plan.badge && <PlanBadge label={plan.badge.label} tone={plan.badge.tone} />}
      </div>
      <p className="font-manrope mt-3 text-2xl font-bold text-white">
        You pay <span className="text-[#ABFF63]">{formatRands(plan.priceCents)}</span> for {plan.name}
      </p>
      <ul className="mt-3 space-y-1.5">
        {plan.features.map((feature) => (
          <li key={feature.label} className="flex items-center gap-2 font-manrope text-base font-bold text-white">
            <img src={featureIcon} alt="" className="h-3.5 w-4 shrink-0 object-contain" />
            {feature.label}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function SimConfigurationPage() {
  const { planId = '' } = useParams()
  const navigate = useNavigate()
  const { selection, save } = usePackageSelectionStore()
  const groupId = useId()
  const iccidErrorId = `${groupId}-iccid-error`

  const planState = useFlowPlan(planId)
  const flow = planState.status === 'ready' ? planState.flow : null
  const [simOption, setSimOption] = useState<SimOption | null>(
    selection?.planId === planId ? selection.simOption : null,
  )
  const [iccid, setIccid] = useState(selection?.planId === planId ? (selection.iccid ?? '') : '')
  const [iccidError, setIccidError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [compatOpen, setCompatOpen] = useState(false)

  if (planState.status === 'missing') {
    return <Navigate to="/subscriptions" replace />
  }

  const canContinue =
    !submitting && simOption !== null && (simOption !== 'has-sim' || isValidIccidFormat(iccid))

  const handleContinue = async () => {
    if (!flow || !simOption || submitting) return

    if (simOption === 'esim') {
      setCompatOpen(true)
      return
    }
    if (simOption !== 'has-sim') {
      setSheetOpen(true)
      return
    }

    if (!isValidIccidFormat(iccid)) {
      setIccidError(ICCID_FORMAT_ERROR)
      return
    }

    setSubmitting(true)
    setIccidError(null)
    try {
      const outcome = await checkSimPublic(iccid)
      if (!outcome.ok) {
        setIccidError(outcome.message)
        return
      }
      setSheetOpen(true)
    } finally {
      setSubmitting(false)
    }
  }

  const buildSelection = (inCart: boolean): PackageSelection | null => {
    if (!flow || !simOption) return null
    return {
      planId: flow.plan.id,
      simOption,
      ...(simOption === 'has-sim' ? { iccid: normalizeIccid(iccid) } : {}),
      ...(inCart ? { inCart: true } : {}),
    }
  }

  const commitAndGo = (path: string) => {
    const next = buildSelection(selection?.planId === flow?.plan.id && selection?.inCart === true)
    if (!next) return
    save(next)
    navigate(path)
  }

  const addToCartLater = () => {
    const next = buildSelection(true)
    if (!next) return
    save(next)
    setSheetOpen(false)
    navigate(CART_PATH)
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-900 text-white">
      <Navbar />
      <main className="mx-auto w-full max-w-[490px] px-4 pt-10 pb-16 sm:pt-14">
        {planState.status === 'error' ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-24 text-center">
            <p className="font-manrope text-sm text-white">We couldn't load your plan. Please try again.</p>
            <button
              type="button"
              onClick={planState.retry}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D]"
            >
              Try again
            </button>
          </div>
        ) : flow === null ? (
          <div className="flex justify-center py-24" role="status">
            <div className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-white" aria-hidden />
            <span className="sr-only">Loading your plan</span>
          </div>
        ) : (
          <>
            <PlanSummary plan={flow.plan} />

            <h1 className="font-manrope mt-10 text-center text-xl font-semibold text-white" id={`${groupId}-label`}>
              Do you have a SIM?
            </h1>

            <div role="radiogroup" aria-labelledby={`${groupId}-label`} className="mt-5 space-y-2.5">
              {optionsFor(flow.fees).map((option) => {
                const selected = simOption === option.value
                const Icon = option.icon
                return (
                  <div
                    key={option.value}
                    className={clsx(
                      'rounded-lg bg-[#302F35] transition-colors',
                      selected ? 'ring-2 ring-white' : 'ring-1 ring-transparent hover:ring-white/20',
                    )}
                  >
                    <label className="flex cursor-pointer items-center gap-3 p-3.5">
                      <input
                        type="radio"
                        name={`${groupId}-sim`}
                        value={option.value}
                        checked={selected}
                        onChange={() => {
                          setSimOption(option.value)
                          setIccidError(null)
                        }}
                        className="peer sr-only"
                      />
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-white/5 text-[#ABFF63] peer-focus-visible:ring-2 peer-focus-visible:ring-[#ABFF63]">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-manrope block text-[15px] font-semibold text-white">{option.title}</span>
                        <span className="font-manrope block text-xs text-neutral-400">
                          {option.description}
                          {option.value === 'esim' && (
                            <>
                              {' '}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault()
                                  setSimOption('esim')
                                  setIccidError(null)
                                  setCompatOpen(true)
                                }}
                                className="underline underline-offset-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
                              >
                                Check device compatibility
                              </button>
                            </>
                          )}
                        </span>
                      </span>
                      <span className="font-manrope shrink-0 text-sm font-bold text-white">{option.price}</span>
                    </label>

                    {option.value === 'has-sim' && selected && (
                      <div className="px-3.5 pb-3.5">
                        <TextField
                          variant="dark"
                          label="Please enter your Limes SIM ICCID Number"
                          placeholder="e.g., 8927078220008762165"
                          inputMode="numeric"
                          autoComplete="off"
                          autoFocus
                          value={iccid}
                          maxLength={24}
                          onChange={(e) => {
                            setIccid(e.target.value)
                            setIccidError(null)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void handleContinue()
                            }
                          }}
                          aria-invalid={iccidError ? true : undefined}
                          aria-describedby={iccidError ? iccidErrorId : undefined}
                          error={iccidError ?? undefined}
                          message={iccidError ? undefined : 'Printed at the back of your SIM card. Usually 19-20 digits long.'}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="mt-8 flex items-center justify-center gap-3">
              <Link
                to="/subscriptions"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#26252C] px-5 font-manrope text-sm font-bold text-white transition-colors hover:bg-[#302F35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
              >
                Back
              </Link>
              <button
                type="button"
                onClick={() => void handleContinue()}
                disabled={!canContinue}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Checking SIM…' : 'Continue'}
              </button>
            </div>
          </>
        )}
      </main>
      <Footer />
      <EsimCompatibilitySheet
        open={compatOpen}
        onContinueWithEsim={() => {
          setCompatOpen(false)
          setSheetOpen(true)
        }}
        onGetPhysicalSim={() => {
          setSimOption('physical')
          setCompatOpen(false)
        }}
        onClose={() => setCompatOpen(false)}
      />
      {flow && (
        <AddToCartSheet
          open={sheetOpen}
          planName={flow.plan.name}
          onCreateAccount={() => commitAndGo('/register')}
          onLogin={() => commitAndGo('/signin')}
          onCreateLater={addToCartLater}
          onCancel={() => setSheetOpen(false)}
        />
      )}
    </div>
  )
}
