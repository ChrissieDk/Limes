import { Suspense, useLayoutEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import SEO from './components/SEO'
import { RouteSkeleton } from './modules/auth/components/RouteSkeletons'

export default function RootLayout() {
  const { pathname, hash } = useLocation()

  useLayoutEffect(() => {
    // Pages with a section hash (e.g. /#plans, /subscriptions#build) scroll to it themselves.
    const hasSectionHash = (pathname === '/' || pathname === '/subscriptions') && hash.length > 1
    if (hasSectionHash) {
      return
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <SEO />
      {/* A page's code loads here, so only the page is swapped for its skeleton, never the whole app. */}
      <Suspense fallback={<RouteSkeleton pathname={pathname} />}>
        <Outlet />
      </Suspense>
    </>
  )
}
