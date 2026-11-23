import type { Meta, StoryObj } from '@storybook/react-vite';
import { designerMeta, designerStory } from '../../../storybook/designerDocs';
import WhyChoose from './WhyChoose';

const meta = {
  title: 'Marketing/WhyChoose',
  component: WhyChoose,
  parameters: designerMeta({
    subtitle: 'Build-your-own plan',
    purpose:
      'Interactive allocation tiles plus a summary. Each amount is editable: type a number (data: up to 30 reads as GB, larger as MB, or add a unit like 500mb) or use −/+; the MB/GB switch only changes how data is shown. Buy now saves the built plan and starts the same configure → cart → checkout flow as a fixed plan. Also used on the Subscriptions page with a different heading.',
    states: 'Default allocation (airtime R30, data R100, SMS/voice/WhatsApp R10). −/+ steps by R5; typing accepts any amount up to R1000 per item.',
    usage: 'Full width. Tiles must match the summary height. Data uses the WhatsApp tier rates in the builder (500MB R30, 1GB R40, 2GB R80). Buy now is disabled at R0.',
    fullBleed: true,
  }),
} satisfies Meta<typeof WhyChoose>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: designerStory('Default plan builder. Check icon size, less-rounded stepper chrome, large +/−, and that summary rand values stay large and aligned.'),
};

export const SubscriptionsPage: Story = {
  args: { sectionId: 'build', title: 'Or build out your plan' },
  parameters: designerStory('Subscriptions page variant. Identical builder, only the heading and anchor id change.'),
};
