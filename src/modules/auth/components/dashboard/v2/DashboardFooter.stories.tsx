import type { Meta, StoryObj } from '@storybook/react-vite';
import { designerMeta, designerStory } from '../../../../../storybook/designerDocs';
import DashboardFooter from './DashboardFooter';

const meta = {
  title: 'Dashboard/DashboardFooter',
  component: DashboardFooter,
  parameters: designerMeta({
    subtitle: 'Logged-in footer',
    purpose: 'Closes dashboard pages: contact details and the same Quick Links as the main navbar (Home, Subscriptions, For Businesses, Contact).',
    states: 'Default.',
    usage: 'Full width. Keep Quick Links in step with Navbar.tsx.',
    fullBleed: true,
  }),
} satisfies Meta<typeof DashboardFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: designerStory('Standard dashboard footer. Check column stacking on small widths.'),
};
