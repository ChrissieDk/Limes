import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Truck } from 'lucide-react'
import { warehouseService } from '../services/warehouseService'

const STATUS_LABELS: Record<string, string> = {
  PAYMENT_RECEIVED: 'Payment received',
  ORDER_CREATED: 'Order created',
  WAREHOUSE_PROCESSING: 'Being prepared',
  PICKED_UP: 'Picked up by the courier',
  IN_TRANSIT: 'On its way',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERY_ATTEMPTED: 'Delivery attempted',
  DELIVERED: 'Delivered',
  RETURNED_TO_SENDER: 'Returned to sender',
  CANCELLED: 'Cancelled',
  ON_HOLD: 'On hold',
  EXCEPTION: 'Delivery problem',
}

/**
 * Where a line's SIM delivery has got to, with a link to the full timeline. Shows nothing for a line
 * with no delivery record (a SIM in hand, or one not yet dispatched), so it never adds noise.
 */
export default function DeliveryStatusCard({ msisdn }: { msisdn: string }) {
  const [result, setResult] = useState<{ msisdn: string; status: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    warehouseService
      .getTrackingEventsByMsisdn(msisdn)
      .then((tracking) => {
        if (!cancelled && tracking.events.length > 0) setResult({ msisdn, status: tracking.currentStatus })
      })
      .catch(() => {
        // No record, or the warehouse is unreachable: the tracking page explains either case.
      })
    return () => {
      cancelled = true
    }
  }, [msisdn])

  if (result?.msisdn !== msisdn) return null

  return (
    <section
      aria-label="SIM delivery"
      className="font-manrope flex flex-col items-start justify-between gap-3 rounded-xl bg-[#2e2d33] px-4 py-3 text-white sm:flex-row sm:items-center sm:gap-4"
    >
      <span className="flex items-center gap-3">
        <Truck className="size-5 shrink-0 text-[#FDDA36]" aria-hidden />
        <span>
          SIM delivery: <strong>{STATUS_LABELS[result.status] ?? result.status}</strong>
        </span>
      </span>
      <Link
        to="/dashboard/delivery-tracking"
        className="shrink-0 rounded-lg bg-[#BEFF6B] px-4 py-2.5 text-xs font-bold text-neutral-900 hover:bg-[#ABFF63] sm:py-2"
      >
        Track delivery
      </Link>
    </section>
  )
}
