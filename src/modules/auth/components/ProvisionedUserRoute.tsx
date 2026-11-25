import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { userService } from '../services/userService'
import { ORDER_RECEIVED_PATH, userHasProvisionedSim } from '../utils/userProvisioning'
import { getPackageSelection } from '../flow/packageSelectionStore'

type Props = {
  children: ReactNode
}

export default function ProvisionedUserRoute({ children }: Props) {
  const navigate = useNavigate()
  const location = useLocation()
  const [allowed, setAllowed] = useState(false)

  // Allow users mid-checkout to reach the dashboard modals even without a provisioned SIM.
  const hasPendingPackage = Boolean((location.state as { selectedPackage?: unknown } | null)?.selectedPackage)

  useEffect(() => {
    let cancelled = false
    // Someone who has been through checkout is waiting on provisioning, not browsing plans.
    const unprovisionedPath = getPackageSelection() ? ORDER_RECEIVED_PATH : '/subscriptions'

    const run = async () => {
      try {
        const user = await userService.getCurrentUser()
        if (cancelled) return
        if (!hasPendingPackage && !userHasProvisionedSim(user)) {
          navigate(unprovisionedPath, { replace: true })
          return
        }
        if (!cancelled) setAllowed(true)
      } catch {
        if (cancelled) return
        navigate(unprovisionedPath, { replace: true })
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [hasPendingPackage, navigate])

  if (!allowed) {
    return (
      <div className="min-h-screen bg-neutral-900 flex items-center justify-center">
        <div className="size-8 rounded-full border-2 border-white/20 border-t-white animate-spin" aria-hidden />
        <span className="sr-only">Loading</span>
      </div>
    )
  }

  return <>{children}</>
}
