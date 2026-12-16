import type { Meta, StoryObj } from '@storybook/react-vite';
import { designerMeta, designerStory } from '../../../../storybook/designerDocs';
import {
  SubscriptionCardSkeleton,
} from './SkeletonLoaders';

const meta = {
  title: 'Dashboard/SkeletonLoaders',
  component: SubscriptionCardSkeleton,
  parameters: designerMeta({
    subtitle: 'Dashboard loading placeholders',
    purpose:
      'Shimmer stand-ins that match the shape of dashboard cards so the page does not jump when data arrives.',
    states: 'SIM card, Plan details, Bundle card, Subscription card.',
    usage: 'Use the skeleton that mirrors the real component. Never mix a compact skeleton with a tall card.',
  }),
} satisfies Meta<typeof SubscriptionCardSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SubscriptionCard: Story = {
  render: () => (
    <div className="max-w-3xl">
      <SubscriptionCardSkeleton />
    </div>
  ),
  parameters: designerStory('Wide placeholder for the subscription management block.'),
};
