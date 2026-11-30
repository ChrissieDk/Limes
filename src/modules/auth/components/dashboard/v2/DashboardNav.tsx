import { useEffect, useId, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Bell, Menu, Search, ShoppingCart, UserCircle, X } from 'lucide-react'

const navItems = [
  { label: 'Dashboard', to: '/dashboard', activeBg: '#f5a3d8' },
  { label: 'Delivery Tracking', to: '/dashboard/delivery-tracking', activeBg: '#FDDA36' },
  { label: 'Add a SIM', to: '/subscriptions', activeBg: '#BEFF6B' },
] as const

const iconButton = '-m-1.5 p-1.5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded'

export default function DashboardNav() {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <header className="sticky top-3 z-20 px-4 md:px-6">
      <nav
        aria-label="Dashboard"
        className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-4 rounded-xl bg-[#2e2d33] px-3 py-3 text-white sm:px-4"
      >
        <Link to="/dashboard" className="min-w-0 flex-1 lg:flex-none">
          <img
            src={`${import.meta.env.BASE_URL}images/limes-mobile_horizontal.svg`}
            alt="Limes Mobile"
            className="h-5 w-auto max-w-full object-contain object-left sm:h-7"
          />
        </Link>

        {/* One list for every size: a menu under the bar on phones and tablets, inline from lg. */}
        <ul
          id={menuId}
          className={`${menuOpen ? 'flex' : 'hidden'} order-3 mt-3 w-full flex-col gap-1 border-t border-white/10 pt-3 text-sm lg:order-none lg:mt-0 lg:flex lg:w-auto lg:flex-row lg:items-center lg:border-0 lg:pt-0`}
        >
          {navItems.map((item) => {
            const active = pathname === item.to
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}
                  style={active ? { backgroundColor: item.activeBg } : undefined}
                  className={`font-manrope block whitespace-nowrap rounded-full px-4 py-2.5 font-semibold transition-colors lg:px-3 lg:py-1.5 ${
                    active ? 'text-neutral-900' : 'text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>

        <div className="flex items-center gap-2.5 text-white/80 sm:gap-4">
          <button type="button" aria-label="Search" className={`${iconButton} hidden lg:block`}>
            <Search className="size-5" />
          </button>
          <Link to="/cart" aria-label="Cart" className={iconButton}>
            <ShoppingCart className="size-5" />
          </Link>
          <Link to="/dashboard/notifications" aria-label="Notifications" className={`${iconButton} relative`}>
            <Bell className="size-5" />
            <span className="absolute right-1 top-1 size-2 rounded-full bg-[#ABFF63]" aria-hidden />
          </Link>
          <Link to="/dashboard/profile" aria-label="Profile" className={iconButton}>
            <UserCircle className="size-5" />
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
            className={`${iconButton} lg:hidden`}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>
    </header>
  )
}
