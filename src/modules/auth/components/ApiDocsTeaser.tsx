import { Link } from 'react-router'
import Button from './Button'

export default function ApiDocsTeaser() {
  return (
    <section className="mx-auto max-w-[1280px] px-6 pb-24">
      <div className="flex items-center justify-center font-manrope text-xs text-neutral-400">
        <span className="w-2 h-2 rounded-full bg-blue-400 mr-2 translate-y-[1px]" />
        <span>Built for developers</span>
      </div>

      <h2 className="mt-4 font-manrope font-bold text-white text-[34px] sm:text-[44px] md:text-[56px] text-center leading-[1.05]">
        Ready-to-go API documentation
      </h2>

      <p className="mt-4 text-center text-neutral-400 text-base md:text-lg font-manrope max-w-2xl mx-auto">
        Everything you need to integrate — B2B workflows, subscription management,
        RICA, ordering, and more. Clean docs, real endpoints, no guesswork.
        Interested? Reach out and we’ll share access with you.
      </p>

      <div className="mt-10">
        <div className="rounded-[26px] border-2 border-white/10 bg-neutral-800/50 p-3 sm:p-4">
          <div className="rounded-[18px] overflow-hidden border border-white/10">
            <video
              src={`${import.meta.env.BASE_URL}images/api-video.mov`}
              className="w-full h-auto block"
              autoPlay
              muted
              loop
              playsInline
              controls
            />
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-center">
        <Link to="/contact">
          <Button variant="primary" fullWidth={false} className="h-10 rounded-lg border-0 shadow-none">Request API access</Button>
        </Link>
      </div>
    </section>
  )
}
