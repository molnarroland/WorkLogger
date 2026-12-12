import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, screen } from 'storybook/test';
import { ByTicketPageComponent } from './by-ticket-page.component';

const meta: Meta<ByTicketPageComponent> = { title: 'Pages/By ticket', component: ByTicketPageComponent };
export default meta;
type Story = StoryObj<ByTicketPageComponent>;

export const October: Story = {};
export const Empty: Story = { parameters: { api: { empty: true } } };
export const Hungarian: Story = { parameters: { lang: 'hu' } };
export const PicksATicket: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'NOVA-58' }));
    await expect(await canvas.findByRole('heading', { name: 'NOVA-58' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'NOVA-58' })).toHaveAttribute('aria-pressed', 'true');
  },
};

/** Nothing is reviewed in the sample, so sending only says so, with no question. */
export const SendWithOnlyDrafts: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Send reviewed to Tempo…' }));
    await expect(screen.queryByRole('alertdialog')).toBeNull();
  },
};
