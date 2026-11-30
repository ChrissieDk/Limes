import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import DashboardNav from '../components/dashboard/v2/DashboardNav'
import DashboardFooter from '../components/dashboard/v2/DashboardFooter'
import { paymentService } from '../../payment/services/paymentService'
import { matchesDateQuery, transactionToNotification } from '../utils/notificationDates'
import type { Transaction } from '../components/dashboard/dashboardTypes'

type Category = 'Transactions' | 'Marketing' | 'Services' | 'Account security' | 'Reminders'

interface NotificationItem {
  id: string
  category: Category
  title: string
  body: string[]
  timestamp: string
  unread: boolean
}

const FILTERS = ['All', 'Transactions', 'Marketing', 'Services', 'Account security', 'Reminders'] as const
type Filter = (typeof FILTERS)[number]

const LOREM_1 = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'
const LOREM_2 = 'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.'

// TODO: replace with real notifications once the data source is wired up.
const DUMMY_NOTIFICATIONS: NotificationItem[] = [
  { id: '2', category: 'Marketing', title: 'Lorem ipsum', body: [LOREM_1, LOREM_2], timestamp: '12/09/2026  11:14', unread: false },
  { id: '3', category: 'Services', title: 'Lorem ipsum', body: [LOREM_1, LOREM_2], timestamp: '12/09/2026  11:14', unread: false },
  { id: '4', category: 'Account security', title: 'Lorem ipsum', body: [LOREM_1, LOREM_2], timestamp: '12/09/2026  11:14', unread: false },
  { id: '5', category: 'Reminders', title: 'Lorem ipsum', body: [LOREM_1, LOREM_2], timestamp: '12/09/2026  11:14', unread: false },
]

export default function Notifications() {
  const [items, setItems] = useState(DUMMY_NOTIFICATIONS)
  const [transactions, setTransactions] = useState<NotificationItem[]>([])
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set())
  const [filter, setFilter] = useState<Filter>('All')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    paymentService
      .getTransactionHistory(1, 50)
      .then((response: unknown) => {
        if (cancelled || !Array.isArray(response)) return
        setTransactions(
          (response as Transaction[]).map((tx) => {
            const n = transactionToNotification(tx)
            return { id: n.id, category: 'Transactions', title: n.title, body: n.body, timestamp: n.timestamp, unread: n.success }
          }),
        )
      })
      .catch((err: unknown) => console.error('[Notifications] Error fetching transactions:', err))
    return () => {
      cancelled = true
    }
  }, [])

  const all = useMemo(
    () =>
      [...transactions.map((n) => (seenIds.has(n.id) ? { ...n, unread: false } : n)), ...items],
    [transactions, items, seenIds],
  )
  const visible = all.filter(
    (n) => (filter === 'All' || n.category === filter) && matchesDateQuery(n.timestamp, search),
  )

  const toggle = (id: string) => {
    setOpenId((cur) => (cur === id ? null : id))
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)))
    setSeenIds((prev) => new Set(prev).add(id))
  }

  return (
    <div className="min-h-screen bg-[#1a1a1f] text-white">
      <DashboardNav />

      <main className="mx-auto max-w-[1280px] px-4 pb-10 pt-12 md:px-6">
        <h1 className="font-manrope text-center text-4xl font-bold md:text-5xl">Notifications</h1>

        <div role="group" aria-label="Filter notifications" className="font-manrope mt-12 flex gap-3 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full border border-white px-3.5 py-1 text-base font-semibold transition-colors ${
                filter === f ? 'bg-white text-neutral-900' : 'text-white hover:bg-white/10'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <label className="relative mt-6 block">
          <span className="sr-only">Search by date</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/60" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by date, e.g. 17/10/2026 or October"
            className="font-manrope h-10 w-full rounded-full border border-white/30 bg-transparent pl-10 pr-4 text-sm text-white placeholder:text-neutral-400 focus:border-[#ABFF63] focus:outline-none"
          />
        </label>

        {visible.length === 0 ? (
          <p className="font-manrope mt-6 rounded-lg bg-[#2e2d33] p-6 text-center text-neutral-400">
            {search.trim() ? 'No notifications match that date.' : 'No notifications here yet.'}
          </p>
        ) : (
          <ul className="mt-4 max-h-[28rem] overflow-y-auto overscroll-contain rounded-lg bg-[#2e2d33]">
            {visible.map((n) => {
              const open = openId === n.id
              return (
                <li key={n.id} className={open ? 'border-y-2 border-white first:border-t-0 last:border-b-0' : 'border-t border-white/10 first:border-t-0'}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => toggle(n.id)}
                    className="font-manrope flex w-full items-center justify-between gap-6 px-4 py-3 text-left hover:bg-white/5"
                  >
                    <span className="flex min-w-0 items-start gap-3">
                      <span
                        className={`mt-2 size-2 shrink-0 rounded-full ${n.unread ? 'bg-[#ABFF63]' : 'bg-transparent'}`}
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <span className="block text-lg font-bold">
                          {n.title}
                          {n.unread && <span className="sr-only"> (unread)</span>}
                        </span>
                        {open ? (
                          <span className="mt-1 block space-y-2 text-sm text-white">
                            {n.body.map((p) => (
                              <span key={p} className="block">{p}</span>
                            ))}
                          </span>
                        ) : (
                          <span className="block truncate text-sm text-neutral-400">{n.body[0]}</span>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 whitespace-pre text-sm text-neutral-400">{n.timestamp}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </main>

      <DashboardFooter />
    </div>
  )
}
