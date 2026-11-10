import { useState } from 'react'
import DashboardNav from '../components/dashboard/v2/DashboardNav'
import DashboardFooter from '../components/dashboard/v2/DashboardFooter'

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
  { id: '1', category: 'Transactions', title: 'Successful payment', body: [LOREM_1, LOREM_2], timestamp: '17/10/2026  10:37', unread: true },
  { id: '2', category: 'Marketing', title: 'Lorem ipsum', body: [LOREM_1, LOREM_2], timestamp: '12/09/2026  11:14', unread: false },
  { id: '3', category: 'Services', title: 'Lorem ipsum', body: [LOREM_1, LOREM_2], timestamp: '12/09/2026  11:14', unread: false },
  { id: '4', category: 'Account security', title: 'Lorem ipsum', body: [LOREM_1, LOREM_2], timestamp: '12/09/2026  11:14', unread: false },
  { id: '5', category: 'Reminders', title: 'Lorem ipsum', body: [LOREM_1, LOREM_2], timestamp: '12/09/2026  11:14', unread: false },
]

export default function Notifications() {
  const [items, setItems] = useState(DUMMY_NOTIFICATIONS)
  const [filter, setFilter] = useState<Filter>('All')
  const [openId, setOpenId] = useState<string | null>(null)

  const visible = filter === 'All' ? items : items.filter((n) => n.category === filter)

  const toggle = (id: string) => {
    setOpenId((cur) => (cur === id ? null : id))
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)))
  }

  return (
    <div className="min-h-screen bg-[#1a1a1f] text-white">
      <DashboardNav />

      <main className="mx-auto max-w-3xl px-4 pb-10 pt-12 md:px-6">
        <h1 className="font-manrope text-center text-4xl font-bold md:text-5xl">Notifications</h1>

        <div role="group" aria-label="Filter notifications" className="font-manrope mt-12 flex gap-3 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full border border-white px-3.5 py-1 text-base font-medium transition-colors ${
                filter === f ? 'bg-white text-neutral-900' : 'text-white hover:bg-white/10'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <p className="font-manrope mt-6 rounded-lg bg-[#2e2d33] p-6 text-center text-neutral-400">
            No notifications here yet.
          </p>
        ) : (
          <ul className="mt-6 overflow-hidden rounded-lg bg-[#2e2d33]">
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
