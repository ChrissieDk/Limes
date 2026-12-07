import { Link } from 'react-router'
import PlanBadge from './PlanBadge'
import { configurePathForPlan, formatRands } from '../../catalog/services/publicPlans'
import { usePublicPlanCatalogue } from '../../catalog/hooks/usePublicPlanCatalogue'

const base = import.meta.env.BASE_URL
const featureIcon = `${base}images/plan_pink.png`

/** The landing page features the first three plans in the catalogue's sort order. */
const FEATURED_PLAN_COUNT = 3

export default function Packages() {
  const catalogue = usePublicPlanCatalogue()
  const plans = catalogue.catalogue?.plans.slice(0, FEATURED_PLAN_COUNT) ?? []

  return (
    <section id="packages" className="scroll-mt-24 px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1280px]">
        <div className="flex items-center justify-center gap-2 font-manrope text-sm text-neutral-400">
          <span className="size-1.5 rounded-full bg-[#ABFF63]" />
          Subscriptions
        </div>

        <h2 className="font-manrope mt-4 text-center text-[24px] font-semibold leading-[1.2] md:text-[36px] tracking-normal text-white">
          Flexible subscriptions that suit how you connect
        </h2>
        <p className="font-manrope mt-3 text-center text-sm text-neutral-400 md:text-base">
          Choose from our monthly subscription options with better value built in. Cancel anytime.
        </p>

        {catalogue.status === 'error' && (
          <div role="alert" className="mt-10 flex flex-col items-center gap-3 text-center">
            <p className="font-manrope text-sm text-white">We couldn't load our subscriptions. Please try again.</p>
            <button
              type="button"
              onClick={catalogue.retry}
              className="inline-flex h-9 items-center justify-center rounded-md bg-white px-4 font-manrope text-xs font-bold text-neutral-900 transition-colors hover:bg-neutral-100"
            >
              Try again
            </button>
          </div>
        )}
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.name}
              className="flex flex-col rounded-2xl p-5"
              style={{ backgroundColor: '#302F35' }}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-manrope min-w-0 text-[24px] leading-none font-bold! tracking-tight [overflow-wrap:anywhere] text-white sm:text-[28px]">
                  {plan.name}
                </h3>
                {plan.badge && <PlanBadge label={plan.badge.label} tone={plan.badge.tone} />}
              </div>

              <div className="mt-6 flex flex-1 flex-col gap-2.5">
                {plan.features.map((feature) => (
                  <div key={feature.label} className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <img src={featureIcon} alt="" className="h-4 w-5 shrink-0 object-contain" />
                      <span className="font-manrope text-lg font-bold text-white">{feature.label}</span>
                    </div>
                    <span className="font-manrope shrink-0 text-base text-neutral-400">{feature.duration}</span>
                  </div>
                ))}
              </div>

              <Link
                to={configurePathForPlan(plan.id)}
                className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-white font-manrope text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-100"
              >
                Buy for {formatRands(plan.priceCents)}
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-8 flex justify-center">
          <Link
            to="/subscriptions"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-[#ABFF63] px-6 font-manrope text-sm font-bold text-neutral-900 transition-colors hover:bg-[#99FF4D]"
          >
            See all our subscriptions
          </Link>
        </div>
      </div>
    </section>
  )
}
