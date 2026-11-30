import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, ChevronDown, Lock, LogOut, Pencil, Zap } from 'lucide-react'
import { signOut } from 'firebase/auth'
import { auth } from '../../../config/firebase'
import DashboardNav from '../components/dashboard/v2/DashboardNav'
import DashboardFooter from '../components/dashboard/v2/DashboardFooter'
import TopUpModal from '../components/TopUpModal'
import SavedCards from '../../payment/components/SavedCards'
import { paymentService } from '../../payment/services/paymentService'
import { getAxiosErrorMessage } from '../../../utils/errorMessage'
import { useDashboardData } from './useDashboardData'

interface ActiveSubscription {
  id: string
  planCode: string
  productId: string
  msisdn: string
  amountInRands: number
  hasDynamicServices: boolean
}

const PLAN_NAMES: Record<string, string> = {
  '40021': 'Lite Monthly Subscription',
  '40022': '300MB Monthly Subscription',
  PLN_h1tdp1icb27ss2w: '300MB Monthly Subscription',
}

const planName = (s: ActiveSubscription) =>
  PLAN_NAMES[s.planCode] ?? PLAN_NAMES[s.productId] ??
  (s.hasDynamicServices || s.productId === 'DYNAMIC_SERVICES' ? 'Build Your Own Subscription' : `Subscription ${s.productId}`)

const rands = (n: number) => `R${Number.isInteger(n) ? n : n.toFixed(2)}`

function ManageMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const items = [
    { label: 'Change subscription', to: '/subscriptions' },
    { label: 'Cancel subscription', to: '/dashboard/subscriptions' },
  ]

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="font-manrope inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-neutral-900 hover:bg-neutral-200"
      >
        Manage <ChevronDown className="size-4" aria-hidden />
      </button>
      {open && (
        <ul role="menu" className="absolute right-0 z-10 mt-2 w-60 rounded-lg bg-white p-2 shadow-lg">
          {items.map((i) => (
            <li key={i.label} role="none">
              <Link
                role="menuitem"
                to={i.to}
                className="font-manrope flex items-center gap-2 rounded-md px-3 py-2 text-sm font-bold text-neutral-900 hover:bg-neutral-100"
              >
                {i.label} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Profile() {
  const navigate = useNavigate()
  const { simCards, customerName } = useDashboardData(0)
  const [subs, setSubs] = useState<ActiveSubscription[]>([])
  const [subsLoading, setSubsLoading] = useState(true)
  const [subsError, setSubsError] = useState<string | null>(null)
  const [topUpOpen, setTopUpOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    paymentService
      .getAllSubscriptions()
      .then(({ subscriptions }) => {
        if (cancelled) return
        setSubs(
          subscriptions
            .filter((s) => s.isActive && s.status === 'active')
            .map((s) => ({
              id: s.id,
              planCode: s.paystackPlanCode,
              productId: s.productId,
              msisdn: s.msisdn,
              amountInRands: s.amountInRands,
              hasDynamicServices: s.hasDynamicServices,
            })),
        )
      })
      .catch((err: unknown) => {
        if (!cancelled) setSubsError(getAxiosErrorMessage(err, 'Failed to load subscriptions'))
      })
      .finally(() => {
        if (!cancelled) setSubsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleLogout = async () => {
    try {
      await signOut(auth)
    } finally {
      navigate('/signin')
    }
  }

  const firstName = customerName.trim().split(' ')[0]
  const monthlyTotal = subs.reduce((sum, s) => sum + s.amountInRands, 0)
  const phoneNumbers = simCards.map((s) => s.phoneNumber)

  return (
    <div className="min-h-screen bg-[#1a1a1f] text-white">
      <DashboardNav />

      <TopUpModal
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        phoneNumber={phoneNumbers[0]}
        phoneNumbers={phoneNumbers}
      />

      <main className="mx-auto max-w-[1280px] px-4 pb-10 pt-12 md:px-6">
        <header className="text-center">
          <p className="font-manrope flex items-center justify-center gap-2 text-sm text-neutral-300">
            <span className="size-2.5 rounded-full bg-[#ABFF63]" aria-hidden /> Profile
          </p>
          <h1 className="font-manrope mt-4 text-4xl font-bold md:text-5xl">
            {firstName ? `Hi, ${firstName}!` : 'Hi there!'}
          </h1>
          <Link
            to="/dashboard/edit-details"
            className="font-manrope mt-5 inline-flex items-center gap-2 text-lg text-neutral-400 underline hover:text-white"
          >
            Edit details <Pencil className="size-4" aria-hidden />
          </Link>
        </header>

        <section aria-labelledby="subs-heading" className="mt-14">
          <div className="flex items-center justify-between gap-3">
            <h2 id="subs-heading" className="font-manrope text-lg font-bold">Your subscriptions</h2>
            <div className="flex items-center gap-3">
              {subs.length > 0 && <ManageMenu />}
              <button
                type="button"
                onClick={() => setTopUpOpen(true)}
                disabled={phoneNumbers.length === 0}
                className="font-manrope rounded-lg bg-[#BEFF6B] px-4 py-2.5 text-sm font-bold text-neutral-900 hover:bg-[#ABFF63] disabled:opacity-60"
              >
                Top up
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl bg-[#2e2d33]">
            {subsLoading ? (
              <div className="h-24 animate-pulse" aria-busy="true" />
            ) : subsError ? (
              <p role="alert" className="font-manrope p-5 text-sm text-red-400">{subsError}</p>
            ) : subs.length === 0 ? (
              <div className="font-manrope p-5">
                <p className="text-neutral-300">You have no active subscriptions.</p>
                <button
                  type="button"
                  onClick={() => navigate('/subscriptions')}
                  className="mt-3 text-sm font-bold text-[#ABFF63] hover:underline"
                >
                  Browse subscriptions
                </button>
              </div>
            ) : (
              <>
                <ul>
                  {subs.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-4 p-5">
                      <div className="flex items-center gap-4">
                        <img src={`${import.meta.env.BASE_URL}images/plan_lime.svg`} alt="" className="size-10 shrink-0" />
                        <div className="font-manrope">
                          <div className="text-xl font-bold">{planName(s)}</div>
                          <div className="text-sm text-neutral-400">{s.msisdn}</div>
                        </div>
                      </div>
                      <div className="font-manrope text-xl font-bold">{rands(s.amountInRands)}</div>
                    </li>
                  ))}
                </ul>
                <div className="font-manrope flex items-center justify-between border-t border-white/10 px-5 py-4 text-xl font-bold">
                  <span>Your monthly total</span>
                  <span className="text-[#ABFF63]">{rands(monthlyTotal)}</span>
                </div>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="cards-heading" className="mt-14">
          <h2 id="cards-heading" className="font-manrope text-lg font-bold">Your saved cards</h2>
          <div className="mt-4">
            <SavedCards />
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="font-manrope rounded-xl bg-[#2e2d33] p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold"><Lock className="size-4 text-[#ABFF63]" aria-hidden /> Secure &amp; Encrypted</h3>
              <p className="mt-1 text-sm text-neutral-300">Your card details are never stored directly. We use secure tokens provided by Paystack.</p>
            </div>
            <div className="font-manrope rounded-xl bg-[#2e2d33] p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold"><Zap className="size-4 text-[#ABFF63]" aria-hidden /> One-click payments</h3>
              <p className="mt-1 text-sm text-neutral-300">Use saved cards for instant payments without re-entering card details.</p>
            </div>
          </div>
        </section>

        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={handleLogout}
            className="font-manrope inline-flex items-center gap-2 rounded-lg bg-[#2e2d33] px-5 py-3 text-sm font-bold hover:bg-[#3a3940]"
          >
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </div>
      </main>

      <DashboardFooter />
    </div>
  )
}
