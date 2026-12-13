import { Link } from 'react-router'

export default function Footer() {
  const base = import.meta.env.BASE_URL

  // Mirrors the main navbar (Navbar.tsx).
  const links = [
    { label: 'Home', href: '/' },
    { label: 'Subscriptions', href: '/subscriptions' },
    { label: 'For Businesses', href: '/partners' },
    { label: 'Contact', href: '/contact' },
    { label: 'FAQs', href: '/faqs' },
  ]

  const legalLinks = [
    { label: 'Terms & Conditions', href: '/terms-and-conditions' },
    { label: 'Fair Usage Policy', href: '/fair-usage-policy' },
  ]

  return (
    <footer className="mx-auto max-w-[1280px] px-6 pt-16 pb-10">
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-10 items-start">
        <div>
          <img src={`${base}images/limes-mobile_horizontal.svg`} alt="Limes" className="h-10" />
          <p className="font-manrope mt-5 text-[20px] leading-[1.2] font-normal text-white">Stay connected, your way.</p>
          <div className="mt-4 space-y-1 text-sm text-white font-manrope">
            <p>
              <span className="text-neutral-400">Phone:</span>{' '}
              <a href="tel:0800390009" className="hover:text-white transition-colors">
                080 039 0009
              </a>
            </p>
            <p>
              <span className="text-neutral-400">USSD:</span>{' '}
              <a href="tel:*140%23" className="hover:text-white transition-colors">
                *140#
              </a>
            </p>
            <p>
              <span className="text-neutral-400">Email:</span>{' '}
              <a href="mailto:support@simpal.co.za" className="hover:text-white transition-colors">
                support@simpal.co.za
              </a>
            </p>
          </div>
        </div>

        <div>
          <div className="font-manrope text-[20px] leading-[1.2] font-normal text-neutral-400">Quick Links</div>
          <nav aria-label="Quick links" className="font-manrope mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-base font-semibold text-white">
            {links.map((l) => (
              <Link key={l.href} to={l.href} className="hover:text-white transition-colors">
                {l.label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Legal links" className="font-manrope mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-neutral-400">
            {legalLinks.map((l) => (
              <Link key={l.href} to={l.href} className="hover:text-white transition-colors">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="md:justify-self-end">
          <div className="font-manrope text-[20px] leading-[1.2] font-normal text-neutral-400">Connect with us</div>
          <div className="mt-6 flex items-center gap-4">
            <a
              href="https://www.instagram.com/limes.network/"
              aria-label="Instagram"
              target="_blank"
              rel="noreferrer"
              className="text-[#ABFF63] transition-opacity hover:opacity-80"
            >
              <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth={2} className="size-10" aria-hidden>
                <rect x="2" y="2" width="36" height="36" rx="10" />
                <circle cx="20" cy="20" r="8" />
                <circle cx="30" cy="10" r="1.5" fill="currentColor" stroke="none" />
              </svg>
            </a>
          </div>
        </div>
      </div>

      <div className="mt-10 h-px w-full bg-white/20" />
      <div className="font-manrope mt-6 text-sm text-neutral-300">
        Copyright © 2026 Limes. All rights reserved.
      </div>
    </footer>
  )
}
