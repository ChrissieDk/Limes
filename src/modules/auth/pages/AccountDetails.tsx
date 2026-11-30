import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronDown } from 'lucide-react'
import { useNavigate } from 'react-router'
import { auth } from '../../../config/firebase'
import { crmService } from '../../crm/services/crmService'
import { getAxiosErrorMessage } from '../../../utils/errorMessage'
import type { GetAccountCustomerResponse, RicaAddress } from '../../../types'
import DashboardNav from '../components/dashboard/v2/DashboardNav'
import DashboardFooter from '../components/dashboard/v2/DashboardFooter'
import { clearDashboardDisplayNameCache } from '../components/dashboardDisplayNameCache'
import TextField from '../components/TextField'

const schema = z.object({
  firstname: z.string().min(1, 'First name is required').max(120),
  lastname: z.string().min(1, 'Last name is required').max(120),
  streetNo: z.string().min(1, 'Street number is required'),
  streetName: z.string().min(1, 'Street name is required'),
  suburb: z.string(),
  city: z.string().min(1, 'City is required'),
  stateOrProvince: z.string().min(1, 'Province / state is required'),
  postCode: z.string().min(1, 'Postal code is required'),
})

type FormValues = z.infer<typeof schema>

function pickPrimaryAddress(data: GetAccountCustomerResponse): RicaAddress | null {
  // The PATCH endpoint updates `customer.address`, so read that first.
  return data.customer?.address?.[0] ?? data.address?.[0] ?? null
}

function mapResponseToFormDefaults(data: GetAccountCustomerResponse): FormValues {
  const addr = pickPrimaryAddress(data)
  return {
    firstname: data.detail?.firstname?.trim() ?? '',
    lastname: data.detail?.lastname?.trim() ?? '',
    streetNo: addr?.streetNo?.trim() ?? '',
    streetName: addr?.streetName?.trim() ?? '',
    suburb: addr?.suburb?.trim() ?? '',
    city: addr?.city?.trim() ?? '',
    stateOrProvince: addr?.stateOrProvince?.trim() ?? '',
    postCode: addr?.postCode?.trim() ?? '',
  }
}

const PROVINCES = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Western Cape',
]

export default function AccountDetails() {
  const navigate = useNavigate()
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const countryRef = useRef<string>('ZA')

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstname: '',
      lastname: '',
      streetNo: '',
      streetName: '',
      suburb: '',
      city: '',
      stateOrProvince: '',
      postCode: '',
    },
  })

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      setLoadError(null)
      setLoading(true)
      try {
        const data = await crmService.getAccountCustomer()
        if (cancelled) return
        const addr = pickPrimaryAddress(data)
        countryRef.current = addr?.country?.trim() || 'ZA'
        reset(mapResponseToFormDefaults(data))
      } catch (e: unknown) {
        if (!cancelled) {
          setLoadError(getAxiosErrorMessage(e, 'Could not load your details'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [reset])

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null)
    setSuccess(false)
    setSubmitting(true)
    try {
      await crmService.updateCustomer({
        isResidential: true,
        detail: {
          firstname: values.firstname.trim(),
          lastname: values.lastname.trim(),
          requireSecurityQuestions: false,
        },
        address: [
          {
            addressType: 1,
            streetNo: values.streetNo.trim(),
            streetName: values.streetName.trim(),
            suburb: values.suburb.trim(),
            city: values.city.trim(),
            stateOrProvince: values.stateOrProvince.trim(),
            postCode: values.postCode.trim(),
            country: countryRef.current,
          },
        ],
      })
      const uid = auth.currentUser?.uid
      if (uid) clearDashboardDisplayNameCache(uid)
      setSuccess(true)
    } catch (e: unknown) {
      setSubmitError(getAxiosErrorMessage(e, 'Save failed'))
    } finally {
      setSubmitting(false)
    }
  }

  const province = watch('stateOrProvince')
  const provinceOptions = province && !PROVINCES.includes(province) ? [province, ...PROVINCES] : PROVINCES

  return (
    <div className="min-h-screen bg-[#1a1a1f] text-white">
      <DashboardNav />

      <main className="mx-auto max-w-[1280px] px-4 pb-10 pt-12 md:px-6">
        <header className="text-center">
          <p className="font-manrope flex items-center justify-center gap-2 text-sm text-neutral-300">
            <span className="size-2.5 rounded-full bg-[#ABFF63]" aria-hidden /> Profile
          </p>
          <h1 className="font-manrope mt-4 text-4xl font-bold md:text-5xl">Edit your details</h1>
        </header>

        <div className="mt-12">
          {loading && (
            <p className="font-manrope py-8 text-center text-sm text-neutral-400">Loading your details…</p>
          )}
          {!loading && loadError && <p role="alert" className="py-4 text-center text-sm text-red-400">{loadError}</p>}
          {!loading && !loadError && (
            <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField label="First name" variant="panel" error={errors.firstname?.message} {...register('firstname')} />
                <TextField label="Last name" variant="panel" error={errors.lastname?.message} {...register('lastname')} />
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <TextField label="Street number" variant="panel" error={errors.streetNo?.message} {...register('streetNo')} />
                <TextField label="Street name" variant="panel" error={errors.streetName?.message} {...register('streetName')} />
                <TextField label="Suburb" variant="panel" error={errors.suburb?.message} {...register('suburb')} />
                <TextField label="City" variant="panel" error={errors.city?.message} {...register('city')} />
                <label className="grid gap-2">
                  <span className="font-manrope text-sm text-white">Province</span>
                  <span className="relative">
                    <select
                      {...register('stateOrProvince')}
                      className="font-manrope h-[52px] w-full appearance-none rounded-lg border border-transparent bg-[#302F35] px-4 pr-10 text-white focus:border-white/30 focus:outline-none"
                    >
                      <option value="">Select province</option>
                      {provinceOptions.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-white" aria-hidden />
                  </span>
                  {errors.stateOrProvince && <span className="text-sm text-red-400">{errors.stateOrProvince.message}</span>}
                </label>
                <TextField label="Post code" variant="panel" error={errors.postCode?.message} {...register('postCode')} />
              </div>

              {submitError && <p role="alert" className="text-center text-sm text-red-400">{submitError}</p>}
              {success && <p role="status" className="font-manrope text-center text-sm text-[#ABFF63]">Your details were saved.</p>}

              <div className="font-manrope mt-2 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/profile')}
                  className="rounded-lg bg-[#2e2d33] px-5 py-3 text-sm font-bold text-white hover:bg-[#3a3940]"
                >
                  Back to Profile
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#BEFF6B] px-5 py-3 text-sm font-bold text-neutral-900 hover:bg-[#ABFF63] disabled:opacity-60"
                >
                  {submitting ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      <DashboardFooter />
    </div>
  )
}
