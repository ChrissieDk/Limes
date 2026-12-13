/**
 * Placeholders shown while a page's code or its first data is on the way. They keep the page's
 * frame (nav bar, content blocks) on screen so nothing is torn down and rebuilt.
 */

const block = 'animate-pulse rounded-xl bg-[#2e2d33]'

/** The dashboard's frame: nav bar, line switcher and balances. Also used for the dashboard's own first load. */
export function DashboardSkeleton({ withNav = true }: { withNav?: boolean }) {
  return (
    <div className="space-y-5" aria-busy="true">
      {withNav && <div className={`${block} mx-auto mt-3 h-14 max-w-[1280px]`} />}
      <div className={`${block} h-14`} />
      <div className={`${block} h-44`} />
      <span className="sr-only">Loading</span>
    </div>
  )
}

/** The dashboard page with its nav bar, as the route guard and page loader show it. */
export function DashboardPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#1a1a1f] px-4 md:px-6">
      <DashboardSkeleton />
    </div>
  )
}

/** A generic page: nav bar, a heading and a couple of content blocks. */
export function PageSkeleton() {
  return (
    <div className="min-h-screen bg-neutral-900 px-4 pt-6 md:px-6" aria-busy="true">
      <div className="mx-auto max-w-[1280px] space-y-6">
        <div className={`${block} h-14`} />
        <div className="mx-auto h-9 w-64 max-w-full animate-pulse rounded-lg bg-[#2e2d33]" />
        <div className={`${block} mx-auto h-64 max-w-[490px]`} />
      </div>
      <span className="sr-only">Loading</span>
    </div>
  )
}

/** The skeleton that matches the page about to open. */
export function RouteSkeleton({ pathname }: { pathname: string }) {
  return pathname.startsWith('/dashboard') ? <DashboardPageSkeleton /> : <PageSkeleton />
}
