import type { Meta, StoryObj } from '@storybook/react-vite'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { designerMeta, designerStory } from '../../../storybook/designerDocs'
import SimConfigurationPage from './SimConfigurationPage'

function Routed({ planId }: { planId: string }) {
  const router = createMemoryRouter(
    [{ path: '/subscriptions/:planId/configure', element: <SimConfigurationPage /> }],
    { initialEntries: [`/subscriptions/${planId}/configure`] },
  )
  return <RouterProvider router={router} />
}

const meta = {
  title: 'Flow/SimConfigurationPage',
  component: Routed,
  parameters: designerMeta({
    subtitle: 'Pre-login: do you have a SIM?',
    purpose:
      'First step after picking a plan. Confirms the plan, then asks whether the customer wants an eSIM, a delivered physical SIM, or already has one (ICCID entry).',
    states: 'Default (nothing selected), has-SIM with ICCID field, unknown plan redirects. Data is stubbed until the public endpoints exist.',
    usage: 'Centred 490px column on the dark shell. Back returns to subscriptions; Continue is gated on a valid selection.',
    fullBleed: true,
  }),
} satisfies Meta<typeof Routed>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { planId: 'limes130' },
  parameters: designerStory('Nothing selected: Continue disabled. Choose "I already have a physical Limes SIM" to see the ICCID field.'),
}

export const UnlimitedPlan: Story = {
  args: { planId: 'unlimited' },
  parameters: designerStory('Plan with two features and the pink badge.'),
}
