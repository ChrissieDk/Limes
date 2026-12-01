import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import TextField from '../components/TextField'
import SelectField from '../components/SelectField'
import { usePackageSelectionStore } from '../flow/packageSelectionStore'
import { getDetailsDraft, saveDetailsDraft } from '../flow/detailsDraftStore'
import { describeSignupError, saveSignupDetails } from '../flow/signupApi'
import {
  COUNTRY_OPTIONS,
  ID_TYPE_OPTIONS,
  PROVINCE_OPTIONS,
  TITLE_OPTIONS,
  preLoginDetailsSchema,
  type PreLoginDetailsInput,
  type PreLoginDetailsValues,
} from '../validation/preLoginDetailsSchema'

export const DETAILS_PATH = '/your-details'
export const DETAILS_BACK_PATH = '/cart'
export const DETAILS_NEXT_STEP_PATH = '/upload-documents'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const emptyValues: PreLoginDetailsInput = {
  title: '',
  firstname: '',
  lastname: '',
  idType: '',
  idNumber: '',
  billEmail: '',
  streetAddress: '',
  suburb: '',
  city: '',
  stateOrProvince: '',
  postCode: '',
  country: '',
}

export default function DetailsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { selection } = usePackageSelectionStore()
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  // Set when another step sent the customer back here, for example after the session expired.
  const flowState = (location.state as { flowError?: unknown } | null)?.flowError
  const flowError = typeof flowState === 'string' ? flowState : null

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<PreLoginDetailsInput, unknown, PreLoginDetailsValues>({
    resolver: zodResolver(preLoginDetailsSchema),
    defaultValues: { ...emptyValues, ...getDetailsDraft() },
    mode: 'onBlur',
  })

  useEffect(() => {
    const subscription = watch((values) => saveDetailsDraft(values as Partial<PreLoginDetailsInput>))
    return () => subscription.unsubscribe()
  }, [watch])

  if (!selection) {
    return <Navigate to="/subscriptions" replace />
  }

  const onSubmit = async (values: PreLoginDetailsValues) => {
    if (submitting) return
    saveDetailsDraft(values)
    setSubmitting(true)
    setSubmitError(null)
    try {
      await saveSignupDetails(values)
      navigate(DETAILS_NEXT_STEP_PATH)
    } catch (err) {
      setSubmitError(describeSignupError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-900 text-white">
      <Navbar />
      <main className="mx-auto w-full max-w-[666px] px-4 pt-10 pb-16 sm:pt-14">
        <div className="flex items-center justify-center gap-2 font-manrope text-sm text-neutral-400">
          <span className="size-1.5 rounded-full bg-[#ABFF63]" />
          Subscriptions
        </div>
        <h1 className="font-manrope mt-4 text-center text-[32px] font-bold leading-[1.15] text-white sm:text-[40px]">
          You’re a few steps away
        </h1>
        <p className="font-manrope mt-3 text-center text-base text-white sm:text-lg">
          Join the community where your mobile plan actually makes sense for you.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-10">
          <div className="grid grid-cols-1 gap-x-3.5 gap-y-5 sm:grid-cols-2">
            <SelectField
              label="Title"
              placeholder="Select title"
              options={toOptions(TITLE_OPTIONS)}
              error={errors.title?.message}
              {...register('title')}
            />
            <TextField
              variant="panel"
              label="First name*"
              placeholder="John"
              autoComplete="given-name"
              error={errors.firstname?.message}
              {...register('firstname')}
            />
            <TextField
              variant="panel"
              label="Last name*"
              placeholder="Doe"
              autoComplete="family-name"
              error={errors.lastname?.message}
              {...register('lastname')}
            />
            <SelectField
              label="ID type*"
              placeholder="Select type"
              options={ID_TYPE_OPTIONS}
              error={errors.idType?.message}
              {...register('idType')}
            />
            <TextField
              variant="panel"
              label="ID number*"
              placeholder="0000"
              autoComplete="off"
              inputMode="text"
              error={errors.idNumber?.message}
              {...register('idNumber')}
            />
            <TextField
              variant="panel"
              type="email"
              label="Email for billing*"
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.billEmail?.message}
              {...register('billEmail')}
            />
          </div>

          <div className="mt-12 grid grid-cols-1 gap-x-3.5 gap-y-5 sm:grid-cols-2">
            <TextField
              variant="panel"
              label="Street name*"
              placeholder="12 Church Street"
              autoComplete="address-line1"
              message="Include your street number"
              error={errors.streetAddress?.message}
              {...register('streetAddress')}
            />
            <TextField
              variant="panel"
              label="Suburb*"
              placeholder="Durbanville"
              autoComplete="address-level3"
              error={errors.suburb?.message}
              {...register('suburb')}
            />
            <TextField
              variant="panel"
              label="City*"
              placeholder="Cape Town"
              autoComplete="address-level2"
              error={errors.city?.message}
              {...register('city')}
            />
            <SelectField
              label="Province*"
              placeholder="Select province"
              options={toOptions(PROVINCE_OPTIONS)}
              error={errors.stateOrProvince?.message}
              {...register('stateOrProvince')}
            />
            <TextField
              variant="panel"
              label="Post code*"
              placeholder="0000"
              autoComplete="postal-code"
              inputMode="numeric"
              error={errors.postCode?.message}
              {...register('postCode')}
            />
            <SelectField
              label="Country*"
              placeholder="Select country"
              options={toOptions(COUNTRY_OPTIONS)}
              error={errors.country?.message}
              {...register('country')}
            />
          </div>

          {flowError && !submitError && (
            <p role="alert" className="font-manrope mt-6 text-center text-sm text-red-400">
              {flowError}
            </p>
          )}
          {submitError && (
            <p role="alert" className="font-manrope mt-6 text-center text-sm text-red-400">
              {submitError}
            </p>
          )}

          <div className="mt-8 flex items-center justify-center gap-3">
            <Link
              to={DETAILS_BACK_PATH}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#26252C] px-5 font-manrope text-sm font-bold text-white transition-colors hover:bg-[#302F35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63]"
            >
              Back
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ABFF63] px-5 font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        </form>
      </main>
      <Footer />
    </div>
  )
}
