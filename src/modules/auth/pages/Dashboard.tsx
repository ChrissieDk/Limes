import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router';
import type { CatalogProduct } from '../../../types/catalog';
import TopUpModal from '../components/TopUpModal';
import ShippingModal from '../components/ShippingModal';
import ChoosePackageModal from '../components/ChoosePackageModal';
import { subscriptionService } from '../../subscription/services/subscriptionService';
import type { SimCard as SimCardModel } from '../components/dashboard/dashboardTypes.ts';
import { TransactionsModal } from '../components/dashboard/TransactionsComponents.tsx';
import DashboardNav from '../components/dashboard/v2/DashboardNav';
import DashboardFooter from '../components/dashboard/v2/DashboardFooter';
import LineSwitcher from '../components/dashboard/v2/LineSwitcher';
import BalancesPanel from '../components/dashboard/v2/BalancesPanel';
import { PortNumberModal } from '../components/dashboard/PortNumberModal.tsx';
// Migrated product switch paused — Choose Plan is the real plan-assignment path.
// import { SwitchToContractModal } from '../components/dashboard/SwitchToContractModal.tsx';
import { normalizeMsisdn } from '../../../utils/phoneFormat';
import { getAxiosErrorMessage } from '../../../utils/errorMessage';
import { useDashboardData } from './useDashboardData';
// import { PRODUCT_IDS } from './usePackageSelection';

function Dashboard() {
  const location = useLocation();
  const [currentSimIndex, setCurrentSimIndex] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSim, setModalSim] = useState<SimCardModel | null>(null);
  const [shippingModalOpen, setShippingModalOpen] = useState(false);
  const [choosePackageModalOpen, setChoosePackageModalOpen] = useState(false);
  const [transactionsModalOpen, setTransactionsModalOpen] = useState(false);
  const [portNumberModalOpen, setPortNumberModalOpen] = useState(false);
  // const [switchToContractModalOpen, setSwitchToContractModalOpen] = useState(false);
  const [activatingSim, setActivatingSim] = useState<string | null>(null);
  const [portingInProgressMsisdns, setPortingInProgressMsisdns] = useState<Record<string, true>>(() => {
    try {
      const stored = localStorage.getItem('limes_porting_in_progress')
      if (!stored) return {}
      const parsed = JSON.parse(stored) as string[]
      return Array.isArray(parsed) ? Object.fromEntries(parsed.map((m) => [m, true])) : {}
    } catch {
      return {}
    }
  });

  const {
    simCards,
    setSimCards,
    balancesLoading,
    transactions,
    customerAddress,
    customerEmail,
    customerName,
    customerPhone,
    ricaComplete,
    ricaStatusChecked,
    canActivate,
    setCanActivate,
    setSimIsActive,
    refresh,
  } = useDashboardData(currentSimIndex);

  // Listen for payment success events to trigger refresh
  useEffect(() => {
    const handlePaymentSuccess = () => refresh()
    window.addEventListener('limes:payment-success', handlePaymentSuccess)
    return () => window.removeEventListener('limes:payment-success', handlePaymentSuccess)
  }, [refresh]);

  // Get selected package from navigation state
  // Navigation state is runtime-unsafe; we trust the package-selection page
  // to send a well-shaped object and validate at the modal level.
  const navState = location.state as Record<string, unknown> | null
  const selectedPackageFromState = navState?.selectedPackage as CatalogProduct | undefined
  const selectedPackage = (navState?.selectedPackage as Record<string, unknown> | undefined) || {
    productId: '7029225P',
    simPackageProductId: '7029225P',
    name: 'Lite Plan',
    price: 199.99,
    packageType: 'prepaid',
    simStatus: 'has-sim',
    planChargeType: 'monthly',
    features: {
      mobileData: '10GB',
      messaging: '10 SMS',
      phone: '10 Min',
    },
  }

  // Auto-open correct modal based on RICA status when package is selected
  const packageSelectionHandledRef = useRef(false);
  useEffect(() => {
    if (packageSelectionHandledRef.current) return;
    if (selectedPackageFromState && ricaStatusChecked) {
      packageSelectionHandledRef.current = true;
      if (ricaComplete) {
        setShippingModalOpen(true);
      } else {
        setChoosePackageModalOpen(true);
      }
      window.history.replaceState({}, document.title);
    }
  }, [selectedPackageFromState, ricaComplete, ricaStatusChecked]);

  // const handleSwitchToContract = async (msisdn: string, _productId: string) => {
  //   try {
  //     await subscriptionService.migrateToContract(msisdn, PRODUCT_IDS.CONTRACT_SA)
  //     refresh()
  //   } catch (err) {
  //     throw new Error(getAxiosErrorMessage(err, 'Failed to switch to subscription'))
  //   }
  // }

  const handlePortConfirm = async (limesMsisdn: string, numberToPortFrom: string) => {
    const normalizedLimes = normalizeMsisdn(limesMsisdn)
    const normalizedPortFrom = normalizeMsisdn(numberToPortFrom)
    if (normalizedLimes.length < 9) throw new Error('Please enter a valid Limes number')
    if (normalizedPortFrom.length < 9) throw new Error('Please enter a valid number to port from')
    try {
      await subscriptionService.portNumber(normalizedLimes, normalizedPortFrom)
      setPortingInProgressMsisdns((prev) => {
        const next: Record<string, true> = { ...prev, [normalizedLimes]: true }
        try {
          localStorage.setItem('limes_porting_in_progress', JSON.stringify(Object.keys(next)))
        } catch {
          /* ignore */
        }
        return next
      })
      refresh()
    } catch (err) {
      throw new Error(getAxiosErrorMessage(err, 'Failed to submit porting request'))
    }
  }

  const handleActivate = async (sim: SimCardModel) => {
    if (!sim.phoneNumber) {
      console.error('[Activate] No phone number for SIM:', sim);
      return;
    }

    setActivatingSim(sim.phoneNumber);

    try {
      const ordersResponse = await subscriptionService.processPendingOrders(sim.phoneNumber);
      const servicesResponse = await subscriptionService.processPendingDynamicServices(sim.phoneNumber);

      if (ordersResponse.success || servicesResponse.success) {
        const statusResponse = await subscriptionService.checkSimActive(sim.phoneNumber);
        setCanActivate(prev => ({
          ...prev,
          [sim.phoneNumber]: statusResponse.isActive && (statusResponse.hasPendingOrders || statusResponse.hasPendingDynamicServices || false)
        }));
        setSimIsActive(prev => ({
          ...prev,
          [sim.phoneNumber]: statusResponse.isActive
        }));

        // Trigger balance refresh by mutating simCards reference
        setSimCards(prev => [...prev])
      } else {
        console.error('[Activate] Failed to process pending items');
        console.error('[Activate] Orders:', ordersResponse.message);
        console.error('[Activate] Services:', servicesResponse.message);
      }
    } catch (err) {
      console.error('[Activate] Error processing pending items:', err);
    } finally {
      setActivatingSim(null);
    }
  };

  const handlePay = () => {
    console.log('Proceeding to payment...');
  };

  const handleChoosePackageModalClose = () => {
    setChoosePackageModalOpen(false);
  };

  const currentSim = simCards[currentSimIndex];

  return (
    <div className="min-h-screen bg-[#1a1a1f]">
      <DashboardNav />

      <TopUpModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        phoneNumber={modalSim?.phoneNumber}
        phoneNumbers={simCards.map((s) => s.phoneNumber)}
      />
      <PortNumberModal
        open={portNumberModalOpen}
        onClose={() => setPortNumberModalOpen(false)}
        currentMsisdn={simCards[currentSimIndex]?.phoneNumber ?? ''}
        onConfirm={handlePortConfirm}
      />
      {/* <SwitchToContractModal
        open={switchToContractModalOpen}
        onClose={() => setSwitchToContractModalOpen(false)}
        msisdn={simCards[currentSimIndex]?.phoneNumber ?? ''}
        productId={PRODUCT_IDS.CONTRACT_SA}
        onConfirm={handleSwitchToContract}
      /> */}
      <ChoosePackageModal
        open={choosePackageModalOpen}
        onClose={handleChoosePackageModalClose}
        selectedPackage={selectedPackageFromState}
      />
      {shippingModalOpen && (
        <ShippingModal
          open={shippingModalOpen}
          onClose={() => {
            setShippingModalOpen(false);
          }}
          defaultAddress={customerAddress ? {
            streetNo: customerAddress.streetNo,
            streetName: customerAddress.streetName,
            suburb: customerAddress.suburb,
            city: customerAddress.city,
            stateOrProvince: customerAddress.stateOrProvince,
            postCode: customerAddress.postCode,
            country: customerAddress.country,
          } : undefined}
          selectedPackage={selectedPackage as unknown as Parameters<typeof ShippingModal>[0]['selectedPackage']}
          onPay={handlePay}
          customerEmail={customerEmail}
          customerName={customerName}
          customerPhone={customerPhone}
          ricaData={customerAddress ? {
            address: {
              streetNo: customerAddress.streetNo,
              streetName: customerAddress.streetName,
              suburb: customerAddress.suburb || '',
              city: customerAddress.city,
              stateOrProvince: customerAddress.stateOrProvince,
              postCode: customerAddress.postCode,
              country: customerAddress.country,
            },
            customerInfo: {
              firstname: customerName.split(' ')[0] || '',
              lastname: customerName.split(' ').slice(1).join(' ') || '',
              billEmail: customerEmail,
              phoneNumber: customerPhone
            }
          } : undefined}
        />
      )}
      <main className="mx-auto mt-10 max-w-[calc(72rem+2rem)] space-y-7 px-4 md:max-w-[calc(72rem+3rem)] md:px-6">
        {balancesLoading ? (
          <div className="space-y-5" aria-busy="true">
            <div className="h-14 animate-pulse rounded-xl bg-[#2e2d33]" />
            <div className="h-44 animate-pulse rounded-xl bg-[#2e2d33]" />
          </div>
        ) : !currentSim ? (
          <section className="rounded-xl bg-[#2e2d33] p-6">
            <h2 className="font-manrope text-lg font-bold text-white">No lines yet</h2>
            <p className="font-manrope mt-1 text-sm text-neutral-400">Add a SIM to see your balances here.</p>
          </section>
        ) : (
          <>
            <LineSwitcher sims={simCards} currentIndex={currentSimIndex} onSelect={setCurrentSimIndex} />

            {(activatingSim === currentSim.phoneNumber || canActivate[currentSim.phoneNumber || currentSim.id]) && (
              <section
                role="status"
                className="font-manrope flex items-center justify-between gap-4 rounded-xl bg-[#2e2d33] px-4 py-3 text-white"
              >
                <span>
                  {activatingSim === currentSim.phoneNumber
                    ? 'Activating your SIM… this may take up to 30 seconds.'
                    : 'Your SIM is ready to activate.'}
                </span>
                <button
                  type="button"
                  onClick={() => handleActivate(currentSim)}
                  disabled={activatingSim === currentSim.phoneNumber}
                  className="rounded-lg bg-[#BEFF6B] px-4 py-2 text-xs font-bold text-neutral-900 hover:bg-[#ABFF63] disabled:opacity-60"
                >
                  Activate
                </button>
              </section>
            )}

            <BalancesPanel
              sim={currentSim}
              onBuy={() => { setModalSim(currentSim); setModalOpen(true); }}
              onOpenStatement={() => setTransactionsModalOpen(true)}
            />

            <section className="font-manrope flex items-center justify-between gap-4 rounded-xl bg-[#2e2d33] px-4 py-3 text-white">
              <span>{portingInProgressMsisdns[currentSim.phoneNumber] ? 'Your number port is in progress' : 'Keep your phone number and skip the drama'}</span>
              <button
                type="button"
                onClick={() => setPortNumberModalOpen(true)}
                disabled={!!portingInProgressMsisdns[currentSim.phoneNumber]}
                className="shrink-0 rounded-lg bg-[#BEFF6B] px-4 py-2 text-xs font-bold text-neutral-900 hover:bg-[#ABFF63] disabled:opacity-60"
              >
                Port my number
              </button>
            </section>
          </>
        )}
      </main>

      <TransactionsModal
        open={transactionsModalOpen}
        onClose={() => setTransactionsModalOpen(false)}
        transactions={transactions}
      />
      <DashboardFooter />
    </div>
  );
}

export default Dashboard;
