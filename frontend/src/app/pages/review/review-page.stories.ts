import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, waitFor } from 'storybook/test';
import { ReviewPageComponent } from './review-page.component';

const meta: Meta<ReviewPageComponent> = { title: 'Pages/Review', component: ReviewPageComponent };
export default meta;
type Story = StoryObj<ReviewPageComponent>;

export const October: Story = {};
export const Empty: Story = { parameters: { api: { empty: true } } };
export const Hungarian: Story = { parameters: { lang: 'hu' } };
export const SelectOpensInspector: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'All' }));
    const rows = await canvas.findAllByRole('row');
    await userEvent.click(rows.find((r) => r.hasAttribute('aria-selected'))!);
    await expect(await canvas.findByLabelText('Duration')).toBeVisible();
  },
};
/** Several drafts without their own comment: Mark reviewed saves the suggested ones (their descriptions). */
export const MarkReviewedTakesTheSuggestedComments: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Drafts' }));
    const drafts = () => canvas.queryAllByRole('row').filter((r) => r.hasAttribute('aria-selected'));
    const before = drafts().length;
    await userEvent.click(drafts()[0]);
    await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
    await userEvent.click(await canvas.findByRole('button', { name: 'Mark reviewed' }));
    await waitFor(() => expect(drafts()).toHaveLength(before - 2));
  },
};
