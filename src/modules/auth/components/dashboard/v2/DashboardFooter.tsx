import { Link } from 'react-router'

const quickLinks = [
  { label: 'Home', to: '/' },
  { label: 'How Limes Works', to: '/how-it-works' },
  { label: 'Subscriptions', to: '/subscriptions' },
  { label: 'For Businesses', to: '/partners' },
  { label: 'Contact', to: '/contact' },
  { label: 'FAQs', to: '/faqs' },
]

export default function DashboardFooter() {
  const base = import.meta.env.BASE_URL
  return (
    <footer className="mx-auto max-w-[calc(72rem+2rem)] px-4 pb-10 pt-20 md:max-w-[calc(72rem+3rem)] md:px-6">
      <div className="grid grid-cols-1 gap-10 md:grid-cols-[1fr_2fr_1fr]">
        <div>
          <img src={`${base}images/limes-mobile_horizontal.svg`} alt="Limes Mobile" className="h-8" />
          <p className="font-manrope mt-4 text-white">Stay connected, your way.</p>
          <dl className="font-manrope mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-neutral-500">Phone:</dt>
            <dd><a href="tel:0800390009" className="text-neutral-200 hover:text-white">080 039 0009</a></dd>
            <dt className="text-neutral-500">USSD:</dt>
            <dd><a href="tel:*140%23" className="text-neutral-200 hover:text-white">*140#</a></dd>
            <dt className="text-neutral-500">Email:</dt>
            <dd><a href="mailto:support@simpal.co.za" className="text-neutral-200 hover:text-white">support@simpal.co.za</a></dd>
          </dl>
        </div>

        <div>
          <h2 className="font-manrope text-neutral-400">Quick Links</h2>
          <ul className="font-manrope mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-white">
            {quickLinks.map((l) => (
              <li key={l.label}><Link to={l.to} className="hover:text-[#ABFF63]">{l.label}</Link></li>
            ))}
          </ul>
          <ul className="font-manrope mt-4 flex gap-5 text-xs text-neutral-500">
            <li><Link to="/terms-and-conditions" className="hover:text-white">Terms &amp; Conditions</Link></li>
            <li><Link to="/fair-usage-policy" className="hover:text-white">Fair Usage Policy</Link></li>
          </ul>
        </div>

        <div className="md:text-right">
          <h2 className="font-manrope text-neutral-400">Connect with us</h2>
          <a
            href="https://www.instagram.com/limes.network/"
            target="_blank"
            rel="noreferrer"
            aria-label="Limes on Instagram"
            className="mt-3 inline-flex size-9 items-center justify-center rounded-md border border-[#ABFF63] text-[#ABFF63] hover:bg-[#ABFF63]/10"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.2" cy="6.8" r="0.8" fill="currentColor" />
            </svg>
          </a>
        </div>
      </div>
      <div className="font-manrope mt-12 border-t border-white/15 pt-5 text-xs text-neutral-300">
        Copyright © {new Date().getFullYear()} Limes. All rights reserved.
      </div>
    </footer>
  )
}
