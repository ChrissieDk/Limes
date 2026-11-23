import type { Meta, StoryObj } from '@storybook/react-vite';
import { designerMeta, designerStory } from '../../../../../storybook/designerDocs';
import DashboardNav from './DashboardNav';

const meta = {
  title: 'Dashboard/DashboardNav',
  component: DashboardNav,
  parameters: designerMeta({
    subtitle: 'Logged-in top bar',
    purpose:
      'Navigation inside the product: Dashboard, Delivery Tracking and Add a SIM (opens the subscriptions flow), plus search, cart, notifications and profile icons.',
    states: 'One story per active link.',
    usage: 'Full width at the top of every dashboard page. Do not place page titles in this bar.',
    fullBleed: true,
  }),
} satisfies Meta<typeof DashboardNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Dashboard: Story = {
  parameters: { route: '/dashboard', ...designerStory('Dashboard active: pink pill.') },
};

export const DeliveryTracking: Story = {
  parameters: { route: '/dashboard/delivery-tracking', ...designerStory('Delivery Tracking active: yellow pill.') },
};
