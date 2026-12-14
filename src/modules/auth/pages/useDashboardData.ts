import { useEffect, useState, useRef, useCallback } from 'react'
import { subscriptionService } from '../../subscription/services/subscriptionService'
import { crmService } from '../../crm/services/crmService'
import { getSharedCurrentUser } from '../services/currentUser'
import { paymentService } from '../../payment/services/paymentService'
import { resolveSimSubscriptionId } from '../utils/resolveSimSubscriptionId'
import type { RicaAddress } from '../../../types'
import type { Subscription } from '../../../types/payment'
import type { SimCard, Transaction } from '../components/dashboard/dashboardTypes'
import type { LineSetupStage } from '../components/dashboard/v2/LineSetupCard'

async function fetchSubscriptionsSafely(): Promise<Subscription[]> {
  try {
    const response = await paymentService.getAllSubscriptions()
    return Array.isArray(response.subscriptions) ? response.subscriptions : []
  } catch (err) {
    console.error('[Dashboard] Error fetching subscriptions:', err)
    return []
  }
}

/**
 * Fallback helper to infer package type from productId until the backend
 * returns an explicit `packageType` field on MsisdnData.
 *
 * BACKEND TODO: Once `MsisdnData.packageType` is available from the API,
 * this helper can be removed.
 *
 * NOTE: This only catches users whose current productId still matches the
 * initial SIM package IDs (ending in P). Users who purchased bundles after
 * activation will have different productIds and won't be detected correctly.
 */
function inferPackageType(productId: string): 'prepaid' | 'contract' | undefined {
  const prepaidSimPackageIds = ['7029225P', '7025225P']
  const contractSimPackageIds = ['7027225P', '7023225P', '7024225P']

  if (prepaidSimPackageIds.includes(productId)) return 'prepaid'
  if (contractSimPackageIds.includes(productId)) return 'contract'
  return undefined
}

const IDLE_POLL_MS = 45_000
const WAITING_POLL_MS = 15_000
// The API's delivery job runs every 5 minutes; past this, a manual retry is offered.
const DELIVERY_OVERDUE_MS = 10 * 60_000
// When each active line was first seen waiting, kept across reloads so the overdue clock doesn't restart.
const WAITING_SINCE_KEY = 'limes:line-waiting-since'
// Older entries belong to lines no longer waiting on this device.
const WAITING_SINCE_MAX_AGE_MS = 7 * 24 * 60 * 60_000

function readWaitingSince(): Map<string, number> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(WAITING_SINCE_KEY) ?? '{}')
    if (!stored || typeof stored !== 'object') return new Map()
    const now = Date.now()
    return new Map(
      Object.entries(stored).filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === 'number' && entry[1] <= now && now - entry[1] < WAITING_SINCE_MAX_AGE_MS
      )
    )
  } catch {
    return new Map()
  }
}

function saveWaitingSince(since: Map<string, number>) {
  try {
    if (since.size === 0) localStorage.removeItem(WAITING_SINCE_KEY)
    else localStorage.setItem(WAITING_SINCE_KEY, JSON.stringify(Object.fromEntries(since)))
  } catch {
    // Storage unavailable (private mode): the clock then starts with this page.
  }
}

// How often the dashboard itself asks the API to deliver to an active line that is still waiting.
const AUTO_DELIVER_EVERY_MS = 60_000

export interface DashboardData {
  simCards: SimCard[]
  setSimCards: React.Dispatch<React.SetStateAction<SimCard[]>>
  balancesLoading: boolean
  transactions: Transaction[]
  transactionsLoading: boolean
  customerAddress: RicaAddress | null
  customerEmail: string
  customerName: string
  customerPhone: string
  ricaComplete: boolean
  ricaStatusChecked: boolean
  canActivate: Record<string, boolean>
  setCanActivate: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  /** Where each line is in its setup, while something it was paid for still waits to be delivered. */
  lineSetup: Record<string, LineSetupStage | undefined>
  /** Polls every line's status now (after a manual delivery), refreshing the balances if one has just arrived. */
  checkStatusNow: () => Promise<void>
  simIsActive: Record<string, boolean>
  setSimIsActive: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  activationStatusLoading: boolean
  refresh: () => void
}

export function useDashboardData(currentSimIndex: number): DashboardData {
  // Empty until the user's lines arrive, so the page never renders placeholder lines.
  const [simCards, setSimCards] = useState<SimCard[]>([])
  // The line whose balances request has finished (either way), so the panel shows its skeleton until then.
  const [balancesSettledFor, setBalancesSettledFor] = useState('')
  const [customerAddress, setCustomerAddress] = useState<RicaAddress | null>(null)
  const [customerEmail, setCustomerEmail] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [ricaComplete, setRicaComplete] = useState(false)
  const [ricaStatusChecked, setRicaStatusChecked] = useState(false)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [transactionsLoading, setTransactionsLoading] = useState(true)
  const [canActivate, setCanActivate] = useState<Record<string, boolean>>({})
  const [lineSetup, setLineSetup] = useState<Record<string, LineSetupStage | undefined>>({})
  // The first status poll has answered, so a line still being set up never flashes zero balances first.
  const [setupChecked, setSetupChecked] = useState(false)
  const [simIsActive, setSimIsActive] = useState<Record<string, boolean>>({})
  const [activationStatusLoading, setActivationStatusLoading] = useState(true)

  const balancesFetchedForRef = useRef('')
  const activationPollInFlightRef = useRef(false)
  // Lines that had something waiting at the last poll: when that clears, the API has just delivered it.
  const waitingMsisdnsRef = useRef<Set<string>>(new Set())
  // When each active line was first seen waiting.
  const [initialWaitingSince] = useState(readWaitingSince)
  const waitingSinceRef = useRef<Map<string, number>>(initialWaitingSince)
  const pollNowRef = useRef<() => Promise<void>>(async () => {})
  // When the dashboard last asked the API to deliver to each line.
  const autoDeliveredAtRef = useRef<Map<string, number>>(new Map())

  const refresh = useCallback(() => {
    balancesFetchedForRef.current = ''

    const fetchUserData = async () => {
      try {
        const [user, subscriptions] = await Promise.all([
          getSharedCurrentUser({ force: true }),
          fetchSubscriptionsSafely(),
        ])

        if (user.msisdns && user.msisdns.length > 0) {
          setSimCards((prev) =>
            user.msisdns!.map((msisdnData, index: number) => {
              const msisdn = msisdnData.msisdn
              const existing = prev.find((s) => s.phoneNumber === msisdn)
              return {
                id: String(index + 1),
                name: msisdnData.simDescription ?? `Sim ${index + 1}`,
                phoneNumber: msisdn,
                isActive: msisdnData.hasActiveSubscription,
                hasVoiceTopUp: existing?.hasVoiceTopUp ?? false,
                balances: existing?.balances,
                productId: msisdnData.productId,
                packageType: msisdnData.packageType ?? inferPackageType(msisdnData.productId),
                hasActiveSubscription: msisdnData.hasActiveSubscription,
                subscriptionId: resolveSimSubscriptionId(
                  msisdn,
                  msisdnData.subscriptionId,
                  subscriptions
                ),
                plan: existing?.plan ?? {
                  mobileData: '0GB',
                  airtime: 'R0',
                  messaging: '0SMS',
                  phone: '0 Min',
                },
              }
            })
          )
        }

        const txResponse = await paymentService.getTransactionHistory(1, 10)
        setTransactions(txResponse)
      } catch (err) {
        console.error('[Dashboard] Error refreshing data after payment:', err)
      }
    }

    fetchUserData()
  }, [])

  // Fetch RICA status and user MSISDNs
  useEffect(() => {
    let cancelled = false
    const fetchUserData = async () => {
      try {
        const [user, subscriptions] = await Promise.all([
          getSharedCurrentUser(),
          fetchSubscriptionsSafely(),
        ])
        if (!cancelled) {
          setRicaComplete(user.ricaComplete ?? false)

          if (user.msisdns && user.msisdns.length > 0) {
            const updatedSimCards = user.msisdns.map((msisdnData, index: number) => ({
              id: String(index + 1),
              name: msisdnData.simDescription ?? `Sim ${index + 1}`,
              phoneNumber: msisdnData.msisdn,
              isActive: msisdnData.hasActiveSubscription,
              hasVoiceTopUp: false,
              productId: msisdnData.productId,
              packageType: msisdnData.packageType ?? inferPackageType(msisdnData.productId),
              hasActiveSubscription: msisdnData.hasActiveSubscription,
              subscriptionId: resolveSimSubscriptionId(
                msisdnData.msisdn,
                msisdnData.subscriptionId,
                subscriptions
              ),
              plan: {
                mobileData: '0GB',
                airtime: 'R0',
                messaging: '0SMS',
                phone: '0 Min',
              },
            }))
            setSimCards(updatedSimCards)

            // NOTE: We deliberately do NOT seed simIsActive from hasActiveSubscription.
            // hasActiveSubscription reflects whether the user has a billing subscription,
            // NOT whether the SIM is active on the network. Prepaid users would falsely
            // appear inactive. We let the polling loop below truth every SIM from the API.
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('[Dashboard] Error fetching user data:', err)
          setRicaComplete(false)
        }
      } finally {
        if (!cancelled) {
          setRicaStatusChecked(true)
          setActivationStatusLoading(false)
        }
      }
    }
    fetchUserData()
    return () => {
      cancelled = true
    }
  }, [])

  // Fetch transactions
  useEffect(() => {
    let cancelled = false
    const fetchTransactions = async () => {
      setTransactionsLoading(true)
      try {
        const response = await paymentService.getTransactionHistory(1, 10)
        if (!cancelled) {
          setTransactions(response)
        }
      } catch (err) {
        if (!cancelled) {
          console.error('[Transactions] Error fetching transactions:', err)
        }
      } finally {
        if (!cancelled) setTransactionsLoading(false)
      }
    }
    fetchTransactions()
    return () => {
      cancelled = true
    }
  }, [])

  // Fetch account customer details
  useEffect(() => {
    let cancelled = false
    const fetchAccountCustomer = async () => {
      try {
        const response = await crmService.getAccountCustomer()
        if (cancelled) return

        // Defensive parsing: the backend returns varying shapes.
        // The PATCH endpoint updates `customer.address`, so we read that first.
        // Fallback to top-level `address` for backward compatibility.
        const customerAddr = response.customer?.address?.[0] ?? null
        const topLevelFallback = response.address?.[0] ?? null
        const primaryAddress = customerAddr ?? topLevelFallback

        if (primaryAddress) {
          setCustomerAddress(primaryAddress)
        }

        setCustomerEmail(response.detail?.billMedia?.emailAddress ?? '')
        setCustomerName(
          `${response.detail?.firstname ?? ''} ${response.detail?.lastname ?? ''}`.trim()
        )
        setCustomerPhone(response.phone?.phoneNumber ?? '')
      } catch (err) {
        if (!cancelled) console.error('[Account] Error fetching customer details:', err)
      }
    }
    fetchAccountCustomer()

    // Refetch when the tab regains focus so edits made on other pages
    // (e.g. Edit Details) are reflected immediately.
    const onVisible = () => {
      if (!document.hidden) fetchAccountCustomer()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  // Fetch balances for the currently selected SIM
  useEffect(() => {
    let cancelled = false
    const fetchBalances = async () => {
      if (simCards.length === 0 || !simCards[currentSimIndex]?.phoneNumber) return

      const msisdnToFetch = simCards[currentSimIndex].phoneNumber

      if (balancesFetchedForRef.current === msisdnToFetch) return

      try {
        const response = await subscriptionService.getBalances(msisdnToFetch)
        if (!cancelled && response.balances) {
          balancesFetchedForRef.current = msisdnToFetch

          setSimCards((prevSims) =>
            prevSims.map((sim, idx) => {
              if (idx === currentSimIndex) {
                return {
                  ...sim,
                  balances: response.balances,
                  plan: {
                    ...sim.plan,
                    mobileData:
                      response.balances.find((b) => b.grouping === 'data')?.formattedParts?.value ||
                      sim.plan.mobileData,
                    airtime:
                      response.balances.find(
                        (b) => b.grouping === 'gpa' && b.definitionCode === 'GPA_CREDIT'
                      )?.formattedParts?.value || sim.plan.airtime,
                  },
                }
              }
              return sim
            })
          )
        }
      } catch (err) {
        if (!cancelled) console.error('[Balance] Error fetching balances:', err)
      } finally {
        if (!cancelled) setBalancesSettledFor(msisdnToFetch)
      }
    }
    fetchBalances()
    return () => {
      cancelled = true
    }
  }, [simCards, currentSimIndex])

  // Lightweight activation status refresh for ALL SIMs. Polls faster while a line waits for a delivery, so its
  // balances show soon after it lands. Once a waiting line is active, the dashboard asks the API to deliver at once
  // (/activate) instead of waiting up to 5 minutes for the background job.
  useEffect(() => {
    const msisdns = simCards.map((s) => s.phoneNumber).filter(Boolean)
    if (msisdns.length === 0) return

    let cancelled = false
    let timer: number | undefined

    const scheduleNext = () => {
      if (cancelled) return
      // An immediate poll can overlap a scheduled one; keep a single timer either way.
      window.clearTimeout(timer)
      timer = window.setTimeout(run, waitingMsisdnsRef.current.size > 0 ? WAITING_POLL_MS : IDLE_POLL_MS)
    }

    const run = async () => {
      await tick()
      if (!cancelled) setSetupChecked(true)
      scheduleNext()
    }

    const tick = async () => {
      if (cancelled) return
      if (document.hidden) return
      if (activationPollInFlightRef.current) return

      activationPollInFlightRef.current = true
      try {
        const results = await Promise.allSettled(
          msisdns.map((msisdn) => subscriptionService.checkSimActive(msisdn))
        )
        if (cancelled) return

        let delivered = false
        results.forEach((result, idx) => {
          const msisdn = msisdns[idx]
          if (result.status === 'fulfilled') {
            const response = result.value
            const waiting = response.hasPendingOrders || response.hasPendingDynamicServices || false
            if (waiting) waitingMsisdnsRef.current.add(msisdn)
            else if (waitingMsisdnsRef.current.delete(msisdn)) delivered = true
            setCanActivate((prev) => ({
              ...prev,
              [msisdn]:
                response.isActive &&
                (response.hasPendingOrders || response.hasPendingDynamicServices || false),
            }))
            const since = waitingSinceRef.current
            if (!(response.isActive && waiting)) {
              if (since.delete(msisdn)) saveWaitingSince(since)
            } else if (!since.has(msisdn)) {
              since.set(msisdn, Date.now())
              saveWaitingSince(since)
            }
            const stage: LineSetupStage | undefined = !waiting
              ? undefined
              : !response.isActive
                ? 'activating'
                : Date.now() - since.get(msisdn)! > DELIVERY_OVERDUE_MS
                  ? 'overdue'
                  : 'adding-plan'
            setLineSetup((prev) => (prev[msisdn] === stage ? prev : { ...prev, [msisdn]: stage }))
            if (stage === 'adding-plan') deliverNow(msisdn)
            else autoDeliveredAtRef.current.delete(msisdn)
            setSimIsActive((prev) => ({
              ...prev,
              [msisdn]: response.isActive,
            }))
          }
        })
        // The API's delivery job sends a waiting plan in the background; show its balances without a reload.
        if (delivered) refresh()
      } catch {
        // Silent in background; initial activation checker already logs errors
      } finally {
        activationPollInFlightRef.current = false
      }
    }

    // Fire and forget: the API claims each order once, so this never delivers twice alongside the background job
    // or a manual retry. When it answers, poll at once so the balances show.
    const deliverNow = (msisdn: string) => {
      const last = autoDeliveredAtRef.current.get(msisdn)
      if (last !== undefined && Date.now() - last < AUTO_DELIVER_EVERY_MS) return
      autoDeliveredAtRef.current.set(msisdn, Date.now())
      subscriptionService
        .activateSubscriber(msisdn)
        .catch((err) => console.warn('[Dashboard] Delivering to an active line failed; the API job will retry:', err))
        .finally(() => {
          if (!cancelled) void pollNowRef.current()
        })
    }

    pollNowRef.current = async () => {
      window.clearTimeout(timer)
      await run()
    }
    void run()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simCards.map((s) => s.phoneNumber).join(',')])

  // Loading until the user's lines are known, then until the current line's balances and setup status have answered.
  const currentMsisdn = simCards[currentSimIndex]?.phoneNumber
  const balancesLoading =
    activationStatusLoading ||
    (Boolean(currentMsisdn) && (balancesSettledFor !== currentMsisdn || !setupChecked))

  return {
    simCards,
    setSimCards,
    balancesLoading,
    transactions,
    transactionsLoading,
    customerAddress,
    customerEmail,
    customerName,
    customerPhone,
    ricaComplete,
    ricaStatusChecked,
    canActivate,
    setCanActivate,
    simIsActive,
    setSimIsActive,
    activationStatusLoading,
    lineSetup,
    checkStatusNow: useCallback(() => pollNowRef.current(), []),
    refresh,
  }
}
