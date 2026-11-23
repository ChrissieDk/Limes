import { useLayoutEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import SEO from './components/SEO'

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
      <Outlet />
    </>
  )
}
