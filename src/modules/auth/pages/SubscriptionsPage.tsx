import { useEffect } from 'react'
import { useLocation } from 'react-router'
import Navbar from '../components/Navbar'
import SubscriptionPlans from '../components/SubscriptionPlans'
import WhyChoose from '../components/WhyChoose'
import Footer from '../components/Footer'

export default function SubscriptionsPage() {
  const { hash } = useLocation()

  // "Change plan" from the cart links to #build so a built plan lands back on the builder.
  useEffect(() => {
    if (hash.length > 1) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <div className="min-h-screen bg-neutral-900 text-white overflow-x-hidden">
      <Navbar />
      <SubscriptionPlans />
      <WhyChoose sectionId="build" title="Or build out your plan" />
      <Footer />
    </div>
  )
}
