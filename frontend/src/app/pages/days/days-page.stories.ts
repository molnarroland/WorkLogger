import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, screen, waitFor } from 'storybook/test';
import { DaysPageComponent } from './days-page.component';

const meta: Meta<DaysPageComponent> = { title: 'Pages/Days', component: DaysPageComponent };
export default meta;
type Story = StoryObj<DaysPageComponent>;

/** No day in the route: opens the first one left to do, the 27th with its entry without a ticket. */
export const FirstToDo: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: /October 27/ })).toBeVisible();
    await expect(await canvas.findByRole('textbox', { name: 'Ticket for Code review' })).toBeVisible();
  },
};
export const EmptyDay: Story = { args: { day: '2026-10-29' } };
export const InTempo: Story = { args: { day: '2026-10-14' } };
export const Weekend: Story = { args: { day: '2026-10-31' } };
export const Hungarian: Story = { parameters: { lang: 'hu' } };
export const Dark: Story = { globals: { scheme: 'dark' } };

export const TicketFromAMeeting: Story = {
  args: { day: '2026-10-27' },
  play: async ({ canvas, userEvent }) => {
    // The standup's ticket goes to the entry without one.
    await userEvent.click(await canvas.findByRole('button', { name: 'Use TEAM-12' }, { timeout: 3000 }));
    await waitFor(() => expect(canvas.queryByRole('textbox', { name: 'Ticket for Code review' })).toBeNull());
  },
};

/** The bar names the next step: the missing ticket first, then the review, which saves the comments as they show. */
export const FixAndReview: Story = {
  args: { day: '2026-10-27' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Add the missing ticket' }));
    await expect(canvas.getByRole('textbox', { name: 'Ticket for Code review' })).toHaveFocus();
    await userEvent.click(await canvas.findByRole('button', { name: 'Log Code review to NOVA-58' }));
    await userEvent.click(await canvas.findByRole('button', { name: 'Mark reviewed' }));
    await expect(await canvas.findByRole('button', { name: 'Send day to Tempo' })).toBeEnabled();
    await expect(canvas.getAllByText('Reviewed')).toHaveLength(4);
  },
};

/** The sprint planning no entry covers gets one, and the coding it overlapped gives the time. */
export const LogAMissedMeeting: Story = {
  args: { day: '2026-10-27' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Log 1h: Sprint planning' }));
    await expect(await canvas.findByRole('button', { name: /^TEAM-7\s+Sprint planning$/ })).toBeVisible();
    await expect(canvas.getByText('2h 15m')).toBeVisible();
    await waitFor(() => expect(canvas.queryByRole('button', { name: 'Log 1h: Sprint planning' })).toBeNull());
  },
};

/** A day with drafts can't be sent; reviewed, it is sent by hand after the in-page question (no native alert here). */
export const SendDayToTempo: Story = {
  args: { day: '2026-10-16' },
  play: async ({ canvas, userEvent }) => {
    const review = await canvas.findByRole('button', { name: 'Mark reviewed' });
    await expect(canvas.queryByRole('button', { name: 'Send day to Tempo' })).toBeNull();
    await userEvent.click(review);
    await userEvent.click(await canvas.findByRole('button', { name: 'Send day to Tempo' }));
    const alert = await screen.findByRole('alertdialog', {
      name: /^Send 3 worklogs \(.+\) for .*October 16.* to Tempo\?$/,
    });
    await expect(alert).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Send to Tempo' }));
    await waitFor(() => expect(canvas.queryByRole('button', { name: 'Send day to Tempo' })).toBeNull());
  },
};
