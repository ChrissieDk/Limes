import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import DashboardNav from '../../auth/components/dashboard/v2/DashboardNav'
import DashboardFooter from '../../auth/components/dashboard/v2/DashboardFooter'
import { getSharedCurrentUser } from '../../auth/services/currentUser'
import { warehouseService } from '../services/warehouseService'
import { getAxiosErrorMessage } from '../../../utils/errorMessage'
import { formatDate } from '../../../utils/dateFormat'
import type { TrackingResponseDTO, TrackingEventDTO, ProofOfDeliveryDTO } from '../../../types/warehouse'
import type { MsisdnData } from '../../../types/user'
import {
  Truck,
  Package,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
  RefreshCw,
  X,
  Signature,
  Camera,
  User,
  Phone,
  Calendar,
} from 'lucide-react'

interface SimOption {
  msisdn: string
  name: string
  tracking: TrackingResponseDTO | null
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  ORDER_CREATED: {
    label: 'Order Created',
    color: 'text-blue-400',
    bg: 'bg-blue-400/10',
    icon: <Package className="w-4 h-4" />,
  },
  WAREHOUSE_PROCESSING: {
    label: 'Processing',
    color: 'text-yellow-400',
    bg: 'bg-yellow-400/10',
    icon: <Clock className="w-4 h-4" />,
  },
  PICKED_UP: {
    label: 'Picked Up',
    color: 'text-purple-400',
    bg: 'bg-purple-400/10',
    icon: <Truck className="w-4 h-4" />,
  },
  IN_TRANSIT: {
    label: 'In Transit',
    color: 'text-indigo-400',
    bg: 'bg-indigo-400/10',
    icon: <Truck className="w-4 h-4" />,
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    color: 'text-orange-400',
    bg: 'bg-orange-400/10',
    icon: <MapPin className="w-4 h-4" />,
  },
  DELIVERY_ATTEMPTED: {
    label: 'Delivery Attempted',
    color: 'text-red-400',
    bg: 'bg-red-400/10',
    icon: <AlertCircle className="w-4 h-4" />,
  },
  DELIVERED: {
    label: 'Delivered',
    color: 'text-lime-400',
    bg: 'bg-lime-400/10',
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
  RETURNED_TO_SENDER: {
    label: 'Returned',
    color: 'text-neutral-400',
    bg: 'bg-neutral-400/10',
    icon: <Truck className="w-4 h-4" />,
  },
  CANCELLED: {
    label: 'Cancelled',
    color: 'text-red-400',
    bg: 'bg-red-400/10',
    icon: <X className="w-4 h-4" />,
  },
  ON_HOLD: {
    label: 'On Hold',
    color: 'text-yellow-400',
    bg: 'bg-yellow-400/10',
    icon: <Clock className="w-4 h-4" />,
  },
  EXCEPTION: {
    label: 'Exception',
    color: 'text-red-400',
    bg: 'bg-red-400/10',
    icon: <AlertCircle className="w-4 h-4" />,
  },
  PAYMENT_RECEIVED: {
    label: 'Payment Received',
    color: 'text-lime-400',
    bg: 'bg-lime-400/10',
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
}

function getEventConfig(status: string) {
  return (
    STATUS_CONFIG[status] || {
      label: status,
      color: 'text-neutral-400',
      bg: 'bg-neutral-400/10',
      icon: <Package className="w-4 h-4" />,
    }
  )
}

const formatEventDate = (iso: string | undefined | null) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-ZA', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/-/g, '/')
}

function TimelineEvent({ event }: { event: TrackingEventDTO }) {
  const config = getEventConfig(event.status)
  const showLocation = event.location && event.location !== 'Online'

  return (
    <li className="font-manrope flex items-center justify-between gap-6 px-4 py-3.5">
      <div className="min-w-0">
        <div className="font-bold text-white">{config.label}</div>
        <p className="text-neutral-400">{event.description}</p>
        {showLocation && (
          <p className="text-xs text-neutral-400">
            {event.location}
            {event.locationCode && event.locationCode !== 'WEB' && ` (${event.locationCode})`}
          </p>
        )}
        {event.courierName && (
          <p className="text-xs text-neutral-400">
            {event.courierName}
            {event.trackingUrl && (
              <>
                {' · '}
                <a href={event.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-[#ABFF63] hover:underline">
                  Track
                </a>
              </>
            )}
          </p>
        )}
        {event.estimatedDeliveryWindow && (
          <p className="text-xs text-neutral-400">Estimated: {event.estimatedDeliveryWindow}</p>
        )}
      </div>
      <time dateTime={event.timestamp} className="shrink-0 text-white">{formatEventDate(event.timestamp)}</time>
    </li>
  )
}

function StatusPill({ status }: { status: string }) {
  const delivered = status === 'DELIVERED'
  return (
    <span
      className={`font-manrope inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold uppercase text-neutral-900 ${
        delivered ? 'bg-[#BEFF6B]' : 'bg-[#FDDA36]'
      }`}
    >
      {delivered && <CheckCircle2 className="size-3" aria-hidden />}
      {getEventConfig(status).label}
    </span>
  )
}

function PodModal({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const [pod, setPod] = useState<ProofOfDeliveryDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchPod = async () => {
      try {
        const data = await warehouseService.getProofOfDelivery(orderId)
        setPod(data)
      } catch (err) {
        setError(getAxiosErrorMessage(err, 'Failed to load proof of delivery'))
      } finally {
        setLoading(false)
      }
    }
    fetchPod()
  }, [orderId])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-neutral-800 rounded-2xl border border-neutral-700 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-neutral-800 border-b border-neutral-700 px-5 py-4 flex items-center justify-between">
          <h3 className="font-manrope text-white font-semibold text-lg">Proof of Delivery</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-[#ABFF63] animate-spin" />
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-4">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          {pod && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-neutral-900/50 rounded-xl p-3 border border-neutral-700/50">
                  <div className="font-manrope flex items-center gap-2 text-neutral-500 text-xs mb-1">
                    <Calendar className="w-3 h-3" />
                    <span>Delivered</span>
                  </div>
                  <p className="font-manrope text-white text-sm font-semibold">{formatDate(pod.deliveryDate)}</p>
                </div>
                <div className="bg-neutral-900/50 rounded-xl p-3 border border-neutral-700/50">
                  <div className="font-manrope flex items-center gap-2 text-neutral-500 text-xs mb-1">
                    <User className="w-3 h-3" />
                    <span>Recipient</span>
                  </div>
                  <p className="font-manrope text-white text-sm font-semibold">{pod.recipientName}</p>
                </div>
              </div>

              {pod.deliveryLocation && (
                <div className="bg-neutral-900/50 rounded-xl p-3 border border-neutral-700/50">
                  <div className="font-manrope flex items-center gap-2 text-neutral-500 text-xs mb-1">
                    <MapPin className="w-3 h-3" />
                    <span>Delivery Location</span>
                  </div>
                  <p className="font-manrope text-white text-sm">{pod.deliveryLocation.address}</p>
                  <p className="font-manrope text-neutral-500 text-xs mt-1">
                    {pod.deliveryLocation.latitude.toFixed(5)}, {pod.deliveryLocation.longitude.toFixed(5)}
                  </p>
                </div>
              )}

              {pod.driverName && (
                <div className="bg-neutral-900/50 rounded-xl p-3 border border-neutral-700/50">
                  <div className="font-manrope flex items-center gap-2 text-neutral-500 text-xs mb-1">
                    <Truck className="w-3 h-3" />
                    <span>Driver</span>
                  </div>
                  <p className="font-manrope text-white text-sm">{pod.driverName}</p>
                  {pod.driverContactNumber && (
                    <p className="font-manrope text-neutral-500 text-xs mt-1 flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {pod.driverContactNumber}
                    </p>
                  )}
                </div>
              )}

              {pod.idVerified && (
                <div className="font-manrope flex items-center gap-2 text-lime-400 text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ID verified on delivery</span>
                  {pod.idNumber && <span className="font-manrope text-neutral-500 text-xs">(••••{pod.idNumber.slice(-4)})</span>}
                </div>
              )}

              {pod.notes && (
                <div className="bg-neutral-900/50 rounded-xl p-3 border border-neutral-700/50">
                  <p className="font-manrope text-neutral-400 text-xs mb-1">Notes</p>
                  <p className="font-manrope text-white text-sm">{pod.notes}</p>
                </div>
              )}

              {pod.recipientSignature && (
                <div>
                  <div className="font-manrope flex items-center gap-2 text-neutral-500 text-xs mb-2">
                    <Signature className="w-3 h-3" />
                    <span>Signature</span>
                  </div>
                  <img
                    src={pod.recipientSignature}
                    alt="Recipient signature"
                    className="w-full max-h-32 object-contain bg-white rounded-lg"
                  />
                </div>
              )}

              {pod.deliveryPhoto && (
                <div>
                  <div className="font-manrope flex items-center gap-2 text-neutral-500 text-xs mb-2">
                    <Camera className="w-3 h-3" />
                    <span>Delivery Photo</span>
                  </div>
                  <img
                    src={pod.deliveryPhoto}
                    alt="Delivery photo"
                    className="w-full rounded-lg"
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function isAxiosErrorWithStatus(err: unknown, status: number): boolean {
  const e = err as { response?: { status?: number } } | undefined
  return e?.response?.status === status
}

function isNoTrackingError(err: unknown): boolean {
  return isAxiosErrorWithStatus(err, 403) || isAxiosErrorWithStatus(err, 404)
}

function friendlyWarehouseError(err: unknown): string {
  const msg = getAxiosErrorMessage(err, '').toLowerCase()
  if (msg.includes('circuit')) {
    return 'Our delivery tracking service is temporarily unavailable. Please try again in a few minutes.'
  }
  // The gateway in front of the warehouse rejected our own key. The customer's session is fine.
  if (msg.includes('subscription key')) {
    return "Delivery tracking is unavailable on our side right now. Your order isn't affected. Please try again later or contact support."
  }
  if (msg.includes('unauthorized') || msg.includes('401')) {
    return 'Your session has expired. Please sign in again to view delivery tracking.'
  }
  if (msg.includes('forbidden') || msg.includes('403')) {
    return "We couldn't verify your account. Please contact support if this continues."
  }
  if (msg.includes('network') || !msg) {
    return "We couldn't connect to our delivery tracking service. Please check your internet connection and try again."
  }
  if (msg.includes('500') || msg.includes('internal')) {
    return "We're experiencing a technical issue with delivery tracking. Please try again shortly."
  }
  return 'Something went wrong while loading delivery tracking. Please try again.'
}

function createSyntheticPendingTracking(msisdn: string): TrackingResponseDTO {
  return {
    orderId: 'PENDING',
    trackingNumber: '',
    msisdn,
    currentStatus: 'PAYMENT_RECEIVED',
    estimatedDeliveryDate: undefined,
    events: [
      {
        eventId: `pending-${msisdn}`,
        timestamp: new Date().toISOString(),
        status: 'PAYMENT_RECEIVED',
        description: 'Your payment has been received. Your order will be processed shortly.',
        location: 'Online',
        locationCode: 'WEB',
        eventType: 'INFO',
      },
    ],
  }
}

export default function DeliveryTracking() {
  const navigate = useNavigate()
  const [sims, setSims] = useState<SimOption[]>([])
  const [selectedMsisdn, setSelectedMsisdn] = useState<string>('')
  const [tracking, setTracking] = useState<TrackingResponseDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showPodForOrderId, setShowPodForOrderId] = useState<string | null>(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)



  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])



  const DELIVERY_PRODUCT_ID = '7023225P'

  const loadSimsWithTracking = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const user = await getSharedCurrentUser()
      const allMsisdns: MsisdnData[] = user.msisdns || []

      // The product id on a line can change after purchase (a later top-up replaces it), so it cannot
      // decide whether a SIM was delivered. Ask for every line's tracking: a line with real events is
      // shown, and the delivery product also gets a "payment received" placeholder before dispatch.
      // Fetch tracking for every line in parallel.
      const results = await Promise.all(
        allMsisdns.map(async (msisdnData) => {
          try {
            const data = await warehouseService.getTrackingEventsByMsisdn(msisdnData.msisdn)
            return { msisdn: msisdnData.msisdn, tracking: data as TrackingResponseDTO | null, err: null }
          } catch (e) {
            return { msisdn: msisdnData.msisdn, tracking: null, err: e }
          }
        })
      )

      // Transform errors into synthetic tracking for new orders (403/404 = not yet in warehouse)
      const processed = results.map((r) => {
        if (r.tracking) return r
        if (r.err && isNoTrackingError(r.err)) {
          const awaitingDispatch = allMsisdns.find((m) => m.msisdn === r.msisdn)?.productId === DELIVERY_PRODUCT_ID
          return {
            msisdn: r.msisdn,
            tracking: awaitingDispatch ? createSyntheticPendingTracking(r.msisdn) : null,
            err: null,
          }
        }
        return r
      })

      // Check for real systemic errors (401, 500, network) — only if NO SIMs have any tracking
      const failures = processed.filter((r) => r.err !== null)
      const hasAnyTracking = processed.some((r) => r.tracking !== null)
      if (failures.length === processed.length && processed.length > 0 && !hasAnyTracking) {
        setError(friendlyWarehouseError(failures[0].err))
        setLoading(false)
        return
      }

      const shippedSims: SimOption[] = processed
        .filter((r) => {
          if (!r.tracking) return false
          const events = r.tracking.events
          if (events.length === 0) return false
          return true
        })
        .map((r) => ({
          msisdn: r.msisdn,
          name: allMsisdns.find((m) => m.msisdn === r.msisdn)?.simDescription || r.msisdn,
          tracking: r.tracking,
        }))

      setSims(shippedSims)
      if (shippedSims.length > 0) {
        setSelectedMsisdn(shippedSims[0].msisdn)
        setTracking(shippedSims[0].tracking)
      }
    } catch (err) {
      setError(getAxiosErrorMessage(err, 'Failed to load your account details'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadSimsWithTracking()
  }, [loadSimsWithTracking])

  const handleSelectSim = async (msisdn: string) => {
    setSelectedMsisdn(msisdn)
    setDropdownOpen(false)
    setError(null)
    // Refresh tracking data for the selected SIM
    try {
      const data = await warehouseService.getTrackingEventsByMsisdn(msisdn)
      setTracking(data)
      // Update the sims array with fresh data
      setSims((prev) =>
        prev.map((sim) => (sim.msisdn === msisdn ? { ...sim, tracking: data } : sim))
      )
    } catch (e) {
      if (isNoTrackingError(e)) {
        const pending = createSyntheticPendingTracking(msisdn)
        setTracking(pending)
        setSims((prev) =>
          prev.map((sim) => (sim.msisdn === msisdn ? { ...sim, tracking: pending } : sim))
        )
      } else {
        setError(friendlyWarehouseError(e))
      }
    }
  }

  const isDelivered = tracking?.currentStatus === 'DELIVERED'

  const selectedSim = sims.find((x) => x.msisdn === selectedMsisdn)

  return (
    <div className="min-h-screen bg-[#1a1a1f] text-white">
      <DashboardNav />

      {showPodForOrderId && (
        <PodModal orderId={showPodForOrderId} onClose={() => setShowPodForOrderId(null)} />
      )}

      <main className="mx-auto max-w-[1280px] px-4 pb-10 pt-12 md:px-6">
        <h1 className="font-manrope text-center text-4xl font-bold md:text-5xl">Track your SIM delivery</h1>

        {loading ? (
          <div className="flex items-center justify-center py-20" role="status" aria-label="Loading">
            <Loader2 className="size-8 animate-spin text-[#ABFF63]" />
          </div>
        ) : error && sims.length === 0 ? (
          <p role="alert" className="font-manrope mt-12 rounded-lg bg-[#2e2d33] p-5 text-sm text-red-400">{error}</p>
        ) : sims.length === 0 ? (
          <div className="font-manrope mt-12 rounded-lg bg-[#2e2d33] p-8 text-center">
            <h2 className="text-lg font-bold">No deliveries to track yet</h2>
            <p className="mt-2 text-sm text-neutral-400">
              We couldn&apos;t find a delivery for any of your lines. If you ordered a SIM, tracking appears here once
              it is dispatched; if you have just paid, check back in a few minutes. SIMs you already had in hand
              don&apos;t have delivery tracking.
            </p>
            <button
              type="button"
              onClick={() => void loadSimsWithTracking()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#BEFF6B] px-4 py-2.5 text-xs font-bold text-neutral-900 hover:bg-[#ABFF63]"
            >
              <RefreshCw className="size-4" aria-hidden />
              Check again
            </button>
          </div>
        ) : (
          <>
            <div className="relative mt-12" ref={dropdownRef}>
              <button
                type="button"
                disabled={sims.length < 2}
                aria-haspopup="listbox"
                aria-expanded={dropdownOpen}
                onClick={() => setDropdownOpen((v) => !v)}
                className="font-manrope flex w-full items-center justify-between gap-4 rounded-lg bg-[#2e2d33] px-4 py-3.5 text-left disabled:cursor-default"
              >
                <span className="flex min-w-0 items-center gap-4">
                  <img src={`${import.meta.env.BASE_URL}images/plan_lime.svg`} alt="" className="size-10 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-xl font-bold">{selectedSim?.name || selectedMsisdn}</span>
                    <span className="block text-neutral-400">{selectedMsisdn}</span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-4">
                  {tracking && <StatusPill status={tracking.currentStatus} />}
                  {sims.length > 1 && (
                    <ChevronDown className={`size-6 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} aria-hidden />
                  )}
                </span>
              </button>

              {dropdownOpen && (
                <ul role="listbox" aria-label="Select SIM" className="absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-white/10 bg-[#2e2d33] shadow-xl">
                  {sims.map((sim) => (
                    <li key={sim.msisdn} role="option" aria-selected={selectedMsisdn === sim.msisdn}>
                      <button
                        type="button"
                        onClick={() => handleSelectSim(sim.msisdn)}
                        className={`font-manrope w-full px-4 py-3 text-left hover:bg-white/10 ${
                          selectedMsisdn === sim.msisdn ? 'text-[#ABFF63]' : 'text-white'
                        }`}
                      >
                        <span className="block font-bold">{sim.name}</span>
                        <span className="block text-sm text-neutral-400">{sim.msisdn}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <section aria-label="Order tracking" className="mt-6 overflow-hidden rounded-lg bg-[#2e2d33]">
              {!tracking ? (
                <p className="font-manrope p-8 text-center text-neutral-400">There are no delivery records for this SIM yet.</p>
              ) : (
                <>
                  <div className="font-manrope flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3">
                    <p className="flex flex-wrap items-baseline gap-x-3 text-xl">
                      <span>Order</span>
                      <span className="font-bold">#{tracking.orderId}</span>
                      {tracking.trackingNumber && (
                        <span className="text-sm font-bold text-neutral-400">• {tracking.trackingNumber}</span>
                      )}
                    </p>
                    {isDelivered && (
                      <button
                        type="button"
                        onClick={() => setShowPodForOrderId(tracking.orderId)}
                        className="shrink-0 rounded-lg bg-[#1a1a1f] px-4 py-2.5 text-sm font-bold hover:bg-black"
                      >
                        View POD
                      </button>
                    )}
                  </div>

                  {tracking.currentStatus === 'PAYMENT_RECEIVED' && (
                    <p className="font-manrope border-b border-white/10 px-4 py-3 text-sm text-neutral-300">
                      Your order is being processed. Tracking details will appear once your SIM is dispatched.
                      {tracking.estimatedDeliveryDate && ` Estimated delivery: ${formatEventDate(tracking.estimatedDeliveryDate)}.`}
                    </p>
                  )}

                  {tracking.events.length === 0 ? (
                    <p className="font-manrope p-8 text-center text-sm text-neutral-400">No tracking events available yet.</p>
                  ) : (
                    <ul>
                      {tracking.events.map((event) => (
                        <TimelineEvent key={event.eventId} event={event} />
                      ))}
                    </ul>
                  )}
                </>
              )}
            </section>

            {error && <p role="alert" className="font-manrope mt-4 text-center text-sm text-red-400">{error}</p>}
          </>
        )}

        <div className="font-manrope mt-10 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="rounded-lg bg-[#2e2d33] px-5 py-3 text-sm font-bold hover:bg-[#3a3940]"
          >
            Back to Dashboard
          </button>
          <button
            type="button"
            onClick={() => loadSimsWithTracking()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2e2d33] px-5 py-3 text-sm font-bold hover:bg-[#3a3940] disabled:opacity-50"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            Refresh
          </button>
        </div>
      </main>

      <DashboardFooter />
    </div>
  )
}
