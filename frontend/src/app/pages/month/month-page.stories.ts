import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect } from 'storybook/test';
import { MonthPageComponent } from './month-page.component';

const meta: Meta<MonthPageComponent> = { title: 'Pages/Month', component: MonthPageComponent };
export default meta;
type Story = StoryObj<MonthPageComponent>;

export const October: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('button', { name: 'Add the ticket' })).toBeVisible();
    await expect(canvas.getByText('Oct 29, Oct 30 · 16h still to log')).toBeVisible();
  },
};
export const Dark: Story = { globals: { scheme: 'dark' } };
export const Empty: Story = { parameters: { api: { empty: true } } };
export const Hungarian: Story = { parameters: { lang: 'hu' } };
export const OpensADay: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: /Oct 14, 2026/ }));
    await expect(await canvas.findByRole('heading', { name: /Oct 14, 2026/ })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Open day' })).toHaveAttribute(
      'href',
      expect.stringContaining('/days/2026-10-14'),
    );
  },
};
