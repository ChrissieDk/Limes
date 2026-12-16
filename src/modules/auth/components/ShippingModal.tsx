import { useEffect, useId, useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, MapPin } from 'lucide-react'
import TextField from './TextField'
import type { PublicPlanItem } from '../../catalog/services/publicPlans'
import { SHIPPING_COST_RANDS } from '../../../constants/shipping'
import { useShippingPayment } from '../../payment/hooks/useShippingPayment'
import { formatRands } from '../../catalog/services/publicPlans'

const CONTACT_PHONE_HINT =
  'This number is your current contact number, used for record-keeping purposes. It is not your Limes account number.'



export interface Address {
  streetNo: string
  streetName: string
  suburb?: string
  city: string
  stateOrProvince: string
  postCode: string
  country: string
}

export interface SelectedPackage {
  productId: string
  simPackageProductId?: string  // The actual SIM package product ID (7029225P, 7025225P, 7023225P)
  name: string
  price: number
  priceInCents?: number  // For Paystack payment
  packageType?: 'contract' | 'prepaid'
  simStatus?: 'has-sim' | 'needs-sim'
  planChargeType?: 'once-off' | 'monthly'  // Indicates if it's a one-time or recurring charge
  iccid?: string
  isDynamicPlan?: boolean  // True for contract dynamic plans
  isComboBundle?: boolean  // True for contract combo bundles (m2m_combo)
  planAllocation?: {  // Allocation in Rands for each service (contract dynamic plans)
    data: number
    airtime: number
    sms: number
    voice: number
    whatsapp: number
  }
  comboDetails?: unknown  // Full combo package details (benefits, pricing, etc.)
  assignToMsisdn?: string  // When assigning a plan to an existing active SIM
  isSignupPlan?: boolean  // A catalogue signup plan: paid as a server-priced signup order, no plan order follows
  signupPlanId?: string  // The catalogue plan id, required when isSignupPlan is set
  signupPlanItems?: PublicPlanItem[]  // The plan's contents, for starting its monthly renewal once the line exists
  deliveryCents?: number  // Delivery fee from the plan catalogue; replaces the fixed shipping cost when set
  features?: {
    mobileData?: string
    description?: string
    airtime?: string
    messaging?: string
    phone?: string
  }
}

export interface RicaData {
  address: {
    streetNo: string
    streetName: string
    suburb?: string
    city: string
    stateOrProvince: string
    postCode: string
    country: string
  }
  customerInfo: {
    firstname: string
    lastname: string
    billEmail: string
    phoneNumber: string
  }
}

interface ShippingModalProps {
  open: boolean
  onClose: () => void
  defaultAddress?: Address
  selectedPackage?: SelectedPackage
  onPay?: () => void
  customerEmail?: string
  customerName?: string
  customerPhone?: string
  allocatedMsisdn?: string  // DEPRECATED: Will be removed - MSISDN now allocated after payment
  ricaData?: RicaData  // NEW: RICA data for post-payment subscriber creation
}

// Calculate shipping cost based on SIM status
const getShippingCost = (selectedPackage: SelectedPackage | null): number => {
  if (!selectedPackage) return 0
  if (selectedPackage.deliveryCents !== undefined) return selectedPackage.deliveryCents / 100
  return selectedPackage.simStatus === 'needs-sim' ? SHIPPING_COST_RANDS : 0
}

// Calculate total including shipping
const getTotalWithShipping = (selectedPackage: SelectedPackage | null): number => {
  if (!selectedPackage) return 0
  return selectedPackage.price + getShippingCost(selectedPackage)
}

export default function ShippingModal({ 
  open, 
  onClose, 
  defaultAddress,
  selectedPackage,
  onPay,
  customerEmail = '',
  customerName = '',
  customerPhone = '',
  ricaData
}: ShippingModalProps) {
  const titleId = useId()
  const [showAddAddress, setShowAddAddress] = useState(false)
  const [selectedAddressIndex, setSelectedAddressIndex] = useState(0)
  
  // Customer details for payment
  const [email, setEmail] = useState(customerEmail)
  const [name, setName] = useState(customerName)
  const [phone, setPhone] = useState(customerPhone)
  
  // Address form states
  const [streetNo, setStreetNo] = useState('')
  const [streetName, setStreetName] = useState('')
  const [suburb, setSuburb] = useState('')
  const [city, setCity] = useState('')
  const [stateOrProvince, setStateOrProvince] = useState('')
  const [postCode, setPostCode] = useState('')
  const [country, setCountry] = useState('South Africa')

  // Addresses list (default + any new ones)
  const [addresses, setAddresses] = useState<Address[]>([])
  
  // Payment states
  const {
    isInitializing,
    isVerifyingPayment,
    verificationError,
    paymentSuccess,
    refundRequested,
    priceNotice,
    initializePayment,
  } = useShippingPayment(selectedPackage, ricaData, onPay, onClose)

  const formatAddress = (addr: Address) => {
    const parts = [
      addr.streetNo,
      addr.streetName,
      addr.suburb,
      addr.city,
      addr.stateOrProvince,
      addr.postCode,
      addr.country,
    ].filter(Boolean)
    return parts.join(', ')
  }

  // Set default address when prop changes
  useEffect(() => {
    if (defaultAddress) {
      setAddresses([defaultAddress])
      setSelectedAddressIndex(0)
    }
  }, [defaultAddress])

  // ESC key disabled - user must explicitly click X to close during payment flow
  // useEffect(() => {
  //   if (!open) return
  //   const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
  //   document.addEventListener('keydown', onKey)
  //   return () => document.removeEventListener('keydown', onKey)
  // }, [open, onClose])

  // Update customer details when props change
  useEffect(() => {
    setEmail(customerEmail)
    setName(customerName)
    setPhone(customerPhone)
  }, [customerEmail, customerName, customerPhone]) 

  const handleInitializePayment = async () => {
    if (!email || !name || !phone || !selectedPackage) return
    await initializePayment()
  }

  const handleAddAddress = () => {
    if (!streetNo || !streetName || !city || !stateOrProvince || !postCode) {
      return
    }

    const newAddress: Address = {
      streetNo,
      streetName,
      suburb,
      city,
      stateOrProvince,
      postCode,
      country,
    }

    setAddresses([...addresses, newAddress])
    setSelectedAddressIndex(addresses.length)
    setShowAddAddress(false)
    
    // Reset form
    setStreetNo('')
    setStreetName('')
    setSuburb('')
    setCity('')
    setStateOrProvince('')
    setPostCode('')
    setCountry('South Africa')
  }

  if (!open) return null

  const rands = (amount: number) => formatRands(Math.round(amount * 100))
  const shippingCost = selectedPackage ? getShippingCost(selectedPackage) : 0
  // A SIM already in hand is not shipped, so nothing in the modal should talk about delivery.
  const simInHand = selectedPackage?.simStatus === 'has-sim'
  const featureTiles = selectedPackage
    ? selectedPackage.isDynamicPlan && selectedPackage.planAllocation
      ? [
          { label: 'Mobile data', value: selectedPackage.planAllocation.data },
          { label: 'Airtime', value: selectedPackage.planAllocation.airtime },
          { label: 'SMS', value: selectedPackage.planAllocation.sms },
          { label: 'Voice minutes', value: selectedPackage.planAllocation.voice },
          { label: 'WhatsApp', value: selectedPackage.planAllocation.whatsapp },
        ]
          .filter((tile) => tile.value > 0)
          .map((tile) => ({ label: tile.label, value: rands(tile.value) }))
      : [
          { label: 'Mobile data', value: selectedPackage.features?.mobileData },
          { label: 'Messaging', value: selectedPackage.features?.messaging },
          { label: 'Phone', value: selectedPackage.features?.phone },
          { label: 'Airtime', value: selectedPackage.features?.airtime },
          { label: 'Includes', value: selectedPackage.features?.description },
        ].filter((tile): tile is { label: string; value: string } => !!tile.value)
    : []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
      {/* Backdrop click disabled - user must explicitly click X to close during payment flow */}
      <div className="absolute inset-0 bg-black/60" aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative mx-0 flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-[#2e2d33] text-white shadow-2xl animate-in fade-in zoom-in duration-200 sm:mx-4 sm:max-h-[85vh]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
          <div>
            <h2 id={titleId} className="font-manrope text-[22px] font-semibold leading-[1.1]">
              {simInHand ? 'Confirm your order' : 'Confirm SIM delivery'}
            </h2>
            <p className="font-manrope mt-1 text-sm text-neutral-400">{simInHand ? 'Review your subscription details' : 'Review your subscription and shipping details'}</p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-10 shrink-0 place-items-center rounded-full text-2xl text-neutral-400 transition-colors hover:bg-white/10 hover:text-neutral-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="space-y-6 px-6 pt-5 pb-6">
            {/* Selected Package Section */}
            {selectedPackage && (
              <section className="space-y-3">
                <h3 className="font-manrope text-lg font-semibold text-white">Selected subscription</h3>
                <div className="rounded-lg border border-[#ABFF63] bg-white/5 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={`${import.meta.env.BASE_URL}images/plan_pink.png`}
                        alt=""
                        aria-hidden="true"
                        className="size-9 shrink-0 object-contain select-none"
                      />
                      <div className="min-w-0">
                        <p className="font-manrope text-xl font-bold leading-tight text-white">{selectedPackage.name}</p>
                        {selectedPackage.packageType && (
                          <p className="font-manrope text-xs font-bold text-[#ABFF63]">
                            {selectedPackage.packageType === 'contract' ? 'Monthly subscription' : 'Prepaid'}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 sm:text-right">
                      <p className="font-manrope text-xl font-bold text-white">{rands(selectedPackage.price)}</p>
                      <p className="font-manrope text-xs text-neutral-400">
                        {selectedPackage.isSignupPlan
                          ? 'Plan and SIM, due today'
                          : selectedPackage.planChargeType === 'once-off'
                            ? 'Once-off payment'
                            : 'First month, then auto-renews'}
                      </p>
                    </div>
                  </div>

                  {featureTiles.length > 0 && (
                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {featureTiles.map((tile) => (
                        <div key={tile.label} className="rounded-lg bg-white/5 px-4 py-3">
                          <p className="font-manrope text-xs text-neutral-400">{tile.label}</p>
                          <p className="font-manrope text-base font-bold text-white">{tile.value}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Shipping Address Section (not for a SIM in hand; the account address is used behind the scenes) */}
            {!(simInHand && addresses.length > 0) && (
            <section className="space-y-3">
              <h3 className="font-manrope text-lg font-semibold text-white">Shipping address</h3>

              {!showAddAddress && addresses.length > 0 && (
                <div className="space-y-2.5">
                  {addresses.map((addr, idx) => {
                    const selected = selectedAddressIndex === idx
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedAddressIndex(idx)}
                        aria-pressed={selected}
                        className={`flex w-full items-start gap-3 rounded-lg bg-white/5 p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ABFF63] ${
                          selected ? 'ring-2 ring-white' : 'ring-1 ring-transparent hover:ring-white/20'
                        }`}
                      >
                        <MapPin className="mt-0.5 size-5 shrink-0 text-[#ABFF63]" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="font-manrope block text-base font-semibold text-white">
                            {idx === 0 ? 'Default address' : `Address ${idx + 1}`}
                          </span>
                          <span className="font-manrope block text-sm break-words text-neutral-400">{formatAddress(addr)}</span>
                        </span>
                        {selected && <CheckCircle2 className="size-5 shrink-0 text-[#ABFF63]" aria-hidden />}
                      </button>
                    )
                  })}
                </div>
              )}

              {showAddAddress && (
                <div className="space-y-4 rounded-lg bg-white/5 p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-manrope font-semibold text-white">New shipping address</h4>
                    <button
                      type="button"
                      onClick={() => setShowAddAddress(false)}
                      className="font-manrope text-sm font-semibold text-neutral-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <TextField variant="dark" label="Street number" value={streetNo} onChange={(e) => setStreetNo(e.target.value)} />
                    <TextField variant="dark" label="Street name" value={streetName} onChange={(e) => setStreetName(e.target.value)} />
                    <TextField variant="dark" label="Suburb (optional)" value={suburb} onChange={(e) => setSuburb(e.target.value)} />
                    <TextField variant="dark" label="City" value={city} onChange={(e) => setCity(e.target.value)} />
                    <TextField variant="dark" label="Province" value={stateOrProvince} onChange={(e) => setStateOrProvince(e.target.value)} />
                    <TextField variant="dark" label="Post code" value={postCode} onChange={(e) => setPostCode(e.target.value)} />
                    <TextField variant="dark" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
                  </div>

                  <button
                    type="button"
                    onClick={handleAddAddress}
                    disabled={!streetNo || !streetName || !city || !stateOrProvince || !postCode}
                    className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-white font-manrope text-sm font-bold text-black transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Save address
                  </button>
                </div>
              )}

              {!showAddAddress && addresses.length === 0 && (
                <div className="flex flex-col items-center gap-2 rounded-lg bg-white/5 px-4 py-8 text-center">
                  <MapPin className="size-6 text-neutral-500" aria-hidden />
                  <p className="font-manrope text-sm text-neutral-400">No address on your account yet. Add one in your account details.</p>
                </div>
              )}
            </section>
            )}

            {/* Customer Details for Payment */}
            {!showAddAddress && addresses.length > 0 && selectedPackage && (
              <section className="space-y-3">
                <h3 className="font-manrope text-lg font-semibold text-white">Payment details</h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <TextField
                    variant="dark"
                    label="Email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                  />
                  <TextField variant="dark" label="Full name" value={name} onChange={(e) => setName(e.target.value)} placeholder="John Doe" />
                  <div className="md:col-span-2">
                    <TextField
                      variant="dark"
                      label="Contact phone"
                      hint={CONTACT_PHONE_HINT}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="27123456789"
                    />
                  </div>
                </div>
                {selectedPackage.planChargeType === 'monthly' && (
                  <p className="font-manrope rounded-lg bg-white/5 p-3 text-xs text-neutral-300">
                    <span className="font-bold text-white">Monthly subscription:</span> you'll be charged today for month 1. Your
                    card is saved and charged monthly, starting a month from today. You can cancel anytime.
                  </p>
                )}
              </section>
            )}

            {/* Payment Status Messages */}
            {priceNotice && !verificationError && (
              <div role="status" className="flex items-start gap-3 rounded-lg bg-white/5 p-4 ring-1 ring-amber-300/40">
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-300" aria-hidden />
                <div className="flex-1">
                  <h4 className="font-manrope mb-1 font-semibold text-white">The price has changed</h4>
                  <p className="font-manrope text-sm text-neutral-300">{priceNotice}</p>
                </div>
              </div>
            )}

            {verificationError && (
              <div role="alert" className="flex items-start gap-3 rounded-lg bg-white/5 p-4 ring-1 ring-red-400/40">
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-red-400" aria-hidden />
                <div className="flex-1">
                  <h4 className="font-manrope mb-1 font-semibold text-white">
                    {refundRequested ? 'Payment failed, refund requested' : 'Payment failed'}
                  </h4>
                  <p className="font-manrope text-sm text-neutral-300">{verificationError}</p>
                  {refundRequested && (
                    <p className="font-manrope mt-2 text-sm font-semibold text-red-300">
                      Your payment will be refunded within 5-7 business days.
                    </p>
                  )}
                </div>
              </div>
            )}

            {paymentSuccess && (
              <div role="status" className="flex items-start gap-3 rounded-lg bg-white/5 p-4 ring-1 ring-[#ABFF63]/50">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[#ABFF63]" aria-hidden />
                <div className="flex-1">
                  <h4 className="font-manrope mb-1 font-semibold text-white">Payment successful</h4>
                  <p className="font-manrope text-sm text-neutral-300">{simInHand ? 'Your SIM is being set up. Redirecting…' : 'Your SIM card will be shipped to your address. Redirecting…'}</p>
                </div>
              </div>
            )}

            {isVerifyingPayment && (
              <div role="status" className="flex items-start gap-3 rounded-lg bg-white/5 p-4">
                <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-white" aria-hidden />
                <div className="flex-1">
                  <h4 className="font-manrope mb-1 font-semibold text-white">Confirming your payment…</h4>
                  <p className="font-manrope text-sm text-neutral-300">Please wait while we confirm your payment with the bank.</p>
                </div>
              </div>
            )}

            {/* Summary & Pay Button */}
            {!showAddAddress && addresses.length > 0 && selectedPackage && (
              <div className="space-y-4">
                <div className="overflow-hidden rounded-lg bg-white/5">
                  <div className="space-y-2 px-4 pt-4 pb-3">
                    <div className="flex items-center justify-between">
                      <span className="font-manrope text-sm text-neutral-400">Subscription</span>
                      <span className="font-manrope text-base font-bold text-white">{rands(selectedPackage.price)}</span>
                    </div>
                    {!simInHand && (
                      <div className="flex items-center justify-between">
                        <span className="font-manrope text-sm text-neutral-400">Shipping</span>
                        <span className="font-manrope text-base font-bold text-white">
                          {shippingCost > 0 ? rands(shippingCost) : 'FREE'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.03] px-4 py-3">
                    <span className="font-manrope text-base font-semibold text-white">Total due today</span>
                    <span className="font-manrope text-lg font-bold text-[#ABFF63]" data-testid="shipping-total">
                      {rands(getTotalWithShipping(selectedPackage))}
                    </span>
                  </div>
                  {selectedPackage.isSignupPlan && (
                    <p className="font-manrope px-4 pb-3 text-xs text-neutral-400">Renews monthly until cancelled.</p>
                  )}
                </div>

                {email && name && phone ? (
                  isInitializing || isVerifyingPayment || paymentSuccess ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-[#ABFF63] font-manrope text-sm font-bold text-black opacity-60"
                    >
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                      {isInitializing && 'Starting payment…'}
                      {isVerifyingPayment && 'Confirming payment…'}
                      {paymentSuccess && 'Payment successful'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleInitializePayment}
                      className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#ABFF63] font-manrope text-sm font-bold text-black transition-colors hover:bg-[#99FF4D] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      Pay now
                    </button>
                  )
                ) : (
                  <p className="font-manrope text-center text-sm text-neutral-400">Please fill in all payment details above.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
