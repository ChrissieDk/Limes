import type { Meta, StoryObj } from '@storybook/react-vite';
import { designerMeta, designerStory } from '../../../storybook/designerDocs';
import ShippingModal, { type SelectedPackage } from './ShippingModal';
import { withPaymentMock } from '../../../test/withPaymentMock';

const needsSimPackage: SelectedPackage = {
  productId: '7029225P',
  name: 'Flex 25',
  price: 299,
  priceInCents: 29900,
  packageType: 'contract',
  simStatus: 'needs-sim',
  planChargeType: 'monthly',
  features: { mobileData: '25GB' },
};

const hasSimPackage: SelectedPackage = {
  productId: '7023225P',
  name: 'Lite 10',
  price: 199,
  priceInCents: 19900,
  packageType: 'prepaid',
  simStatus: 'has-sim',
  iccid: '8955012345678901234',
  features: { mobileData: '10GB' },
};

const meta = {
  title: 'Payment/ShippingModal',
  component: ShippingModal,
  decorators: [withPaymentMock],
  args: {
    open: true,
    onClose: () => {},
    customerEmail: 'demo@limes.co.za',
    customerName: 'Demo User',
    customerPhone: '0820000000',
    defaultAddress: {
      streetNo: '12',
      streetName: 'Protea Street',
      suburb: 'Pearly Beach',
      city: 'Gansbaai',
      stateOrProvince: 'Western Cape',
      postCode: '7220',
      country: 'South Africa',
    },
  },
  parameters: designerMeta({
    subtitle: 'Delivery vs activate-on-existing-SIM',
    purpose:
      'Checkout step after a package is chosen. New SIM customers capture a shipping address; existing SIM customers skip to free activation.',
    states: 'Needs a SIM (shipping form), Already has a SIM (free delivery).',
    usage: 'Full-bleed overlay. Pre-fill name, email, and phone from the account. Do not ask for ICCID when they need a SIM posted.',
    fullBleed: true,
  }),
} satisfies Meta<typeof ShippingModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NeedsSimWithShipping: Story = {
  args: { selectedPackage: needsSimPackage },
  parameters: designerStory('New SIM. Address fields are required because a physical SIM has to be posted.'),
};

export const HasSimFreeDelivery: Story = {
  args: { selectedPackage: hasSimPackage },
  parameters: designerStory('SIM already in hand. No address form — confirm activation on the existing ICCID.'),
};

const signupPlanPackage: SelectedPackage = {
  productId: '7023225P',
  simPackageProductId: '7023225P',
  name: 'Mobile Contract Package',
  price: 368.1,
  priceInCents: 36810,
  deliveryCents: 6000,
  packageType: 'contract',
  simStatus: 'needs-sim',
  planChargeType: 'once-off',
  isSignupPlan: true,
  signupPlanId: 'd96a2b69-7a1a-4a67-8024-b2da564967e9',
  features: { description: '30GB data, Unlimited SMS' },
};

export const SignupPlanAddASim: Story = {
  args: { selectedPackage: signupPlanPackage },
  parameters: designerStory(
    'A signed-in customer adding a SIM from the plan catalogue. Price is the plan plus the SIM fee; delivery comes from the catalogue.',
  ),
};
