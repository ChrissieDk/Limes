import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { userService } from '../services/userService'
import { userHasProvisionedSim } from '../utils/userProvisioning'

/**
 * Where a signed-in customer lands after checkout. The dashboard only opens once the
 * account has a provisioned SIM, so until then this page is the end of the flow.
 */
export default function OrderReceivedPage() {
  const [provisioned, setProvisioned] = useState(false)

  useEffect(() => {
    let cancelled = false
    userService
      .getCurrentUser()
      .then((user) => {
        if (!cancelled) setProvisioned(userHasProvisionedSim(user))
      })
      .catch(() => {
        // Stay on the pending state; the dashboard link just doesn't appear.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-900 text-white">
      <Navbar />
      <main className="mx-auto w-full max-w-[666px] px-4 pt-10 pb-16 text-center sm:pt-14">
        <div className="flex items-center justify-center gap-2 font-manrope text-sm text-neutral-400">
          <span className="size-1.5 rounded-full bg-[#ABFF63]" />
          Subscriptions
        </div>
        <h1 className="font-manrope mt-4 text-[32px] font-bold leading-[1.15] text-white sm:text-[40px]">
          {provisioned ? 'Your SIM is ready' : "We've got your order"}
        </h1>
        <p className="font-manrope mt-3 text-base text-white sm:text-lg">
          {provisioned
            ? 'Your account is set up. Head to your dashboard to manage your line.'
            : "We're setting up your account and SIM. Your dashboard unlocks as soon as that's done."}
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          {provisioned ? (
            <Link
              to="/dashboard"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Go to dashboard
            </Link>
          ) : (
            <Link
              to="/subscriptions"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#26252C] px-5 font-manrope text-sm font-bold text-white transition-colors hover:bg-[#302F35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
            >
              Back to subscriptions
            </Link>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
