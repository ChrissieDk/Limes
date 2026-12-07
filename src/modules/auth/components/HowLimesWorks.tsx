const base = import.meta.env.BASE_URL

const steps = [
  {
    step: '01',
    icon: `${base}images/plan_phone.svg`,
    iconBg: 'bg-[#FDDA36]',
    body: 'Choose how much airtime you want monthly.',
  },
  {
    step: '02',
    icon: `${base}images/sms_icon_small.svg`,
    iconBg: 'bg-pink-300',
    body: 'Keep it as airtime or allocate it into bundles.',
  },
  {
    step: '03',
    icon: `${base}images/data_icon.svg`,
    iconBg: 'bg-[#629BFC]',
    body: 'Convert or top up whenever you need.',
  },
  {
    step: '04',
    icon: `${base}images/arrow_icon.svg`,
    iconBg: 'bg-[#CDA7FC]',
    body: 'Change your setup when your needs change.',
  },
]

export default function HowLimesWorks() {
  return (
    <section id="how-limes-works" className="scroll-mt-24 px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1280px]">
        <div className="flex items-center justify-center gap-2 font-manrope text-sm text-neutral-400">
          <span className="size-1.5 rounded-full bg-[#FDDA36]" />
          How Limes works
        </div>

        <h2 className="font-manrope mt-4 text-center text-[24px] font-semibold leading-[1.2] tracking-normal text-white md:text-[36px]">
          Everything you need.
          <br />
          The way you need it.
        </h2>

        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {steps.map((item) => (
            <article
              key={item.step}
              className="flex flex-col items-center rounded-lg px-3 py-5 text-center sm:px-5 sm:py-6"
              style={{ backgroundColor: '#302F35' }}
            >
              <div className={`grid size-10 place-items-center overflow-hidden rounded-md ${item.iconBg}`}>
                <img src={item.icon} alt="" className="h-8 w-8 object-contain" />
              </div>
              <h3 className="font-manrope mt-3 text-lg font-bold! text-white sm:mt-4 sm:text-2xl">Step {item.step}</h3>
              <p className="font-manrope mt-1.5 text-sm leading-snug text-neutral-300 sm:mt-2 sm:text-base">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
