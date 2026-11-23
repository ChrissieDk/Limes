import type { Meta, StoryObj } from '@storybook/react-vite';
import { designerMeta, designerStory } from '../../../../../storybook/designerDocs';
import LineSwitcher from './LineSwitcher';
import type { SimCard } from '../dashboardTypes';

const plan = { mobileData: '', airtime: '', messaging: '', phone: '' };
const sims: SimCard[] = Array.from({ length: 24 }, (_, i) => ({
  id: `sim-${i + 1}`,
  name: `Sim ${i + 1}`,
  phoneNumber: `2764404${String(1000 + i * 37).padStart(4, '0')}`,
  isActive: true,
  hasVoiceTopUp: false,
  plan,
}));

const meta = {
  title: 'Dashboard/LineSwitcher',
  component: LineSwitcher,
  args: { sims, currentIndex: 0, onSelect: () => {} },
  parameters: designerMeta({
    subtitle: 'Switch between lines',
    purpose:
      'Shows the current line and a "Manage lines" button. The list is height-limited and scrolls, with a search box that matches the number (with or without spaces) or the SIM name.',
    states: 'Many lines, Two lines, Single line (button disabled).',
    usage: 'Click Manage lines to open the list. Escape closes it. Keep the list capped so long accounts do not push the page down.',
  }),
} satisfies Meta<typeof LineSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ManyLines: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Manage lines' }));
  },
  parameters: designerStory('Open list with 24 lines. It scrolls and the search box sits on top.'),
};

export const TwoLines: Story = {
  args: { sims: sims.slice(0, 2) },
  parameters: designerStory('Closed, two lines. Manage lines is enabled.'),
};

export const SingleLine: Story = {
  args: { sims: sims.slice(0, 1) },
  parameters: designerStory('Only one line, so Manage lines is disabled.'),
};
