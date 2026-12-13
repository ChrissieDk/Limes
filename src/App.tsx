import * as Sentry from '@sentry/react'
import { lazy, useEffect } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import RootLayout from './RootLayout'
import ProvisionedUserRoute from './modules/auth/components/ProvisionedUserRoute'
import AuthenticatedRoute from './modules/auth/components/AuthenticatedRoute'
import { useAuthState } from './modules/auth/hooks/useAuthState'
import { getSharedCurrentUser } from './modules/auth/services/currentUser'
import { auth } from './config/firebase'
import { RouteSkeleton } from './modules/auth/components/RouteSkeletons'

const SignUp = lazy(() => import('./modules/auth/pages/SignUp'))
const SignIn = lazy(() => import('./modules/auth/pages/SignIn'))
const Dashboard = lazy(() => import('./modules/auth/pages/Dashboard'))
const Profile = lazy(() => import('./modules/auth/pages/Profile'))
const Notifications = lazy(() => import('./modules/auth/pages/Notifications'))
const DashboardPackages = lazy(() => import('./modules/auth/pages/DashboardPackages'))
const PaymentMethods = lazy(() => import('./modules/payment/pages/PaymentMethods'))
const Subscriptions = lazy(() => import('./modules/auth/pages/Subscriptions'))
const AccountDetails = lazy(() => import('./modules/auth/pages/AccountDetails'))
const Landing = lazy(() => import('./modules/auth/pages/Landing'))
const Contact = lazy(() => import('./modules/auth/pages/Contact'))
const HowItWorks = lazy(() => import('./modules/auth/pages/HowItWorks'))
const PartnersPage = lazy(() => import('./modules/auth/pages/PartnersPage'))
const SubscriptionsPage = lazy(() => import('./modules/auth/pages/SubscriptionsPage'))
const SimConfigurationPage = lazy(() => import('./modules/auth/pages/SimConfigurationPage'))
const CartPage = lazy(() => import('./modules/auth/pages/CartPage'))
const DetailsPage = lazy(() => import('./modules/auth/pages/DetailsPage'))
const DocumentsPage = lazy(() => import('./modules/auth/pages/DocumentsPage'))
const CheckoutPage = lazy(() => import('./modules/auth/pages/CheckoutPage'))
const OrderReceivedPage = lazy(() => import('./modules/auth/pages/OrderReceivedPage'))
const PayPage = lazy(() => import('./modules/auth/pages/PayPage'))
const HowToHub = lazy(() => import('./modules/auth/pages/HowToHub'))
const HowToJoinPage = lazy(() => import('./modules/auth/pages/HowToJoinPage'))
const HowToActivate = lazy(() => import('./modules/auth/pages/HowToActivate'))
const HowToTopUp = lazy(() => import('./modules/auth/pages/HowToTopUp'))
const HowToRica = lazy(() => import('./modules/auth/pages/HowToRica'))
const HowToDelivery = lazy(() => import('./modules/auth/pages/HowToDelivery'))
const HowToPort = lazy(() => import('./modules/auth/pages/HowToPort'))
const ForgotPassword = lazy(() => import('./modules/auth/pages/ForgotPassword'))
const VerifyEmail = lazy(() => import('./modules/auth/pages/VerifyEmail'))
const ResetPassword = lazy(() => import('./modules/auth/pages/ResetPassword'))
const AuthAction = lazy(() => import('./modules/auth/pages/AuthAction'))
const TermsAndConditions = lazy(() => import('./modules/auth/pages/TermsAndConditions'))
const FairUsagePolicy = lazy(() => import('./modules/auth/pages/FairUsagePolicy'))
const DeliveryTracking = lazy(() => import('./modules/warehouse/pages/DeliveryTracking'))

import './config/firebase'

const sentryCreateBrowserRouter = Sentry.wrapCreateBrowserRouter(createBrowserRouter)

const router = sentryCreateBrowserRouter(
  [
    {
      element: <RootLayout />,
      children: [
        {
          path: '/',
          element: <Landing />,
        },
        {
          path: '/faqs',
          element: <Navigate to="/contact" replace />,
        },
        {
          path: '/how-it-works',
          element: <HowItWorks />,
        },
        {
          path: '/subscriptions',
          element: <SubscriptionsPage />,
        },
        {
          path: '/subscriptions/:planId/configure',
          element: <SimConfigurationPage />,
        },
        {
          path: '/cart',
          element: <CartPage />,
        },
        {
          path: '/your-details',
          element: <DetailsPage />,
        },
        {
          path: '/upload-documents',
          element: <DocumentsPage />,
        },
        {
          path: '/checkout',
          element: <CheckoutPage />,
        },
        {
          path: '/order-received',
          element: (
            <AuthenticatedRoute>
              <OrderReceivedPage />
            </AuthenticatedRoute>
          ),
        },
        {
          path: '/pay',
          element: (
            <AuthenticatedRoute>
              <PayPage />
            </AuthenticatedRoute>
          ),
        },
        {
          path: '/partners',
          element: <PartnersPage />,
        },
        {
          path: '/how-to',
          element: <HowToHub />,
        },
        {
          path: '/how-to/join',
          element: <HowToJoinPage />,
        },
        {
          path: '/how-to/activate',
          element: <HowToActivate />,
        },
        {
          path: '/how-to/top-up',
          element: <HowToTopUp />,
        },
        {
          path: '/how-to/rica',
          element: <HowToRica />,
        },
        {
          path: '/how-to/delivery',
          element: <HowToDelivery />,
        },
        {
          path: '/how-to/port',
          element: <HowToPort />,
        },
        {
          path: '/register',
          element: <SignUp />,
        },
        {
          path: '/signup',
          element: <SignUp />,
        },
        {
          path: '/signin',
          element: <SignIn />,
        },
        {
          path: '/forgot-password',
          element: <ForgotPassword />,
        },
        {
          path: '/auth/action',
          element: <AuthAction />,
        },
        {
          path: '/auth/verify-email',
          element: <VerifyEmail />,
        },
        {
          path: '/auth/reset-password',
          element: <ResetPassword />,
        },
        {
          path: 'dashboard',
          element: (
            <AuthenticatedRoute>
              <Outlet />
            </AuthenticatedRoute>
          ),
          children: [
            {
              element: (
                <ProvisionedUserRoute>
                  <Outlet />
                </ProvisionedUserRoute>
              ),
              children: [
                { index: true, element: <Dashboard /> },
                { path: 'notifications', element: <Notifications /> },
                { path: 'profile', element: <Profile /> },
                { path: 'payment-methods', element: <PaymentMethods /> },
                { path: 'subscriptions', element: <Subscriptions /> },
                { path: 'delivery-tracking', element: <DeliveryTracking /> },
              ],
            },
            { path: 'packages', element: <DashboardPackages /> },
            { path: 'edit-details', element: <AccountDetails /> },
          ],
        },
        {
          path: '/contact',
          element: <Contact />,
        },
        {
          path: '/terms-and-conditions',
          element: <TermsAndConditions />,
        },
        {
          path: '/terms',
          element: <TermsAndConditions />,
        },
        {
          path: '/fair-usage-policy',
          element: <FairUsagePolicy />,
        },
      ],
    },
  ],
  {
    basename: (import.meta.env.BASE_URL || '/').replace(/\/$/, ''),
  },
)

export default function App() {
  const { ready } = useAuthState()
  // The router is not mounted yet, so read the path from the address bar.
  const basePath = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
  const pathname = window.location.pathname.slice(basePath.length) || '/'

  useEffect(() => {
    // The dashboard's page code and the user lookup then load side by side instead of one after the other.
    if (ready && auth.currentUser && pathname.startsWith('/dashboard')) {
      getSharedCurrentUser().catch(() => undefined)
    }
    // Only the first load matters; later navigation reaches the guard with the page code already loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  if (!ready) return <RouteSkeleton pathname={pathname} />
  return <RouterProvider router={router} />
}
