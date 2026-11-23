import type { Meta, StoryObj } from '@storybook/react-vite';
import { designerMeta, designerStory } from '../../../../../storybook/designerDocs';
import BalancesPanel from './BalancesPanel';
import type { SimCard } from '../dashboardTypes';

const sim: SimCard = {
  id: 'sim-1',
  name: 'Sim 1',
  phoneNumber: '27644049655',
  isActive: true,
  hasVoiceTopUp: true,
  plan: { mobileData: '2GB', airtime: 'R30', messaging: '10', phone: '100' },
};

const meta = {
  title: 'Dashboard/BalancesPanel',
  component: BalancesPanel,
  args: { sim, onBuy: () => {} },
  parameters: designerMeta({
    subtitle: 'Balances and Buy',
    purpose:
      'Airtime, mobile data, SMS, voice and WhatsApp balances for the current line, with a Buy button that opens the top-up. Payment history lives on the Notifications page, not here.',
    states: 'Default.',
    usage: 'Tiles reflow from 2 to 5 columns. The Buy button opens the dark-themed top-up modal.',
  }),
} satisfies Meta<typeof BalancesPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: designerStory('Balances from the plan fallbacks. In the app these come from live balance data.'),
};
