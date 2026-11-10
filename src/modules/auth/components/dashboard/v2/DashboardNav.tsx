import { Link, useLocation } from 'react-router'
import { Bell, Search, ShoppingCart, UserCircle } from 'lucide-react'

const navItems = [
  { label: 'Dashboard', to: '/dashboard', activeBg: '#f5a3d8' },
  { label: 'Delivery Tracking', to: '/dashboard/delivery-tracking', activeBg: '#FDDA36' },
  { label: 'Add a SIM', to: '/dashboard/packages', activeBg: '#BEFF6B' },
] as const

export default function DashboardNav() {
  const { pathname } = useLocation()
  return (
    <header className="sticky top-3 z-20 px-4 md:px-6">
      <nav
        aria-label="Dashboard"
        className="mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-xl bg-[#2e2d33] px-4 py-3 text-white"
      >
        <Link to="/dashboard" className="shrink-0">
          <img src={`${import.meta.env.BASE_URL}images/limes-mobile_horizontal.svg`} alt="Limes Mobile" className="h-7" />
        </Link>
        <ul className="flex items-center gap-1 text-sm">
          {navItems.map((item) => {
            const active = pathname === item.to
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  style={active ? { backgroundColor: item.activeBg } : undefined}
                  className={`font-manrope whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition-colors ${
                    active ? 'text-neutral-900' : 'text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
        <div className="flex items-center gap-4 text-white/80">
          <button type="button" aria-label="Search" className="hover:text-white">
            <Search className="size-5" />
          </button>
          <Link to="/cart" aria-label="Cart" className="hover:text-white">
            <ShoppingCart className="size-5" />
          </Link>
          <Link to="/dashboard/notifications" aria-label="Notifications" className="relative hover:text-white">
            <Bell className="size-5" />
            <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-[#ABFF63]" aria-hidden />
          </Link>
          <Link to="/dashboard/profile" aria-label="Profile" className="hover:text-white">
            <UserCircle className="size-5" />
          </Link>
        </div>
      </nav>
    </header>
  )
}
