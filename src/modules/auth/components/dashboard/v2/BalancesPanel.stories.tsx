import type { Meta, StoryObj } from '@storybook/react-vite';
import { designerMeta, designerStory } from '../../../../../storybook/designerDocs';
import BalancesPanel from './BalancesPanel';
import type { SimCard } from '../dashboardTypes';
import type { Balance } from '../../../../../types';

const sim: SimCard = {
  id: 'sim-1',
  name: 'Sim 1',
  phoneNumber: '27644049655',
  isActive: true,
  hasVoiceTopUp: true,
  plan: { mobileData: '2GB', airtime: 'R30', messaging: '10', phone: '100' },
};

const airtimeBalance: Balance = {
  balanceDefinitionId: '6',
  balanceName: 'GPA',
  initialValue: '1111.11',
  value: '1111.11',
  formatted: 'Airtime: R1111.11',
  grouping: 'gpa',
  rewards: 'false',
  definitionName: 'Airtime',
  definitionCode: 'GPA_CREDIT',
  progress: 0,
  displayOrder: 1.2,
  formattedParts: {
    value: '1111.11',
    initialValue: '1111.11',
    formatted: 'Airtime: R1111.11',
    remainingPercent: 100,
    progressPercent: 0,
    remaining: '1111.11 of 1111.11',
    prepend: 'Airtime: R',
    used: 0,
    symbol: 'R',
  },
};

const meta = {
  title: 'Dashboard/BalancesPanel',
  component: BalancesPanel,
  args: { sim, onBuy: () => {} },
  parameters: designerMeta({
    subtitle: 'Balances and Buy',
    purpose:
      'Airtime, mobile data, SMS, voice and WhatsApp balances for the current line, with a Buy button that opens the top-up. Payment history lives on the Notifications page, not here.',
    states: 'Default; a tile\'s details modal open.',
    usage:
      'Tiles reflow from 2 to 5 columns. The three-dot button on a tile opens a modal with that balance\'s remaining, progress and used. The Buy button opens the dark-themed top-up modal.',
  }),
} satisfies Meta<typeof BalancesPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: designerStory('Balances from the plan fallbacks. In the app these come from live balance data.'),
};

export const WithLiveBalance: Story = {
  args: { sim: { ...sim, balances: [airtimeBalance] } },
  parameters: designerStory('Airtime from live balance data. Press the three dots on the Airtime tile to open its details modal.'),
};
