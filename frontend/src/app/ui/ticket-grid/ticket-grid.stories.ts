import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn, within } from 'storybook/test';
import { oct } from '../../api/testing/story-data';
import { TicketGridComponent } from './ticket-grid.component';

const meta: Meta<TicketGridComponent> = {
  title: 'UI/Ticket grid',
  component: TicketGridComponent,
  args: {
    tickets: oct.tickets,
    days: oct.days,
    toLog: oct.summary.toLog,
    logged: oct.summary.logged,
    selected: 'ORB-231',
    pick: fn(),
  },
  render: (args) => ({
    props: args,
    template: `<wl-ticket-grid [tickets]="tickets" [days]="days" [toLog]="toLog" [logged]="logged" [selected]="selected" (pick)="pick($event)" />`,
  }),
};
export default meta;
type Story = StoryObj<TicketGridComponent>;

export const October: Story = {
  play: async ({ canvas }) => {
    // ORB-231: three days in Tempo, two to log.
    const row = within(canvas.getByRole('row', { name: /^ORB-231/ }));
    await expect(row.getAllByText(/ in Tempo$/)).toHaveLength(3);
    await expect(row.getAllByText(/ to log$/).map((e) => e.textContent)).toEqual(['6h 15m to log', '7h 15m to log']);
    await expect(row.getByText('13h 30m')).toBeVisible();
  },
};
export const Hungarian: Story = { parameters: { lang: 'hu' } };
export const Dark: Story = { globals: { scheme: 'dark' } };

export const PickATicket: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'NOVA-58' }));
    await expect(args.pick).toHaveBeenCalledTimes(1);
    await expect(args.pick).toHaveBeenLastCalledWith('NOVA-58');
    await userEvent.click(canvas.getByRole('button', { name: 'No issue' }));
    await expect(args.pick).toHaveBeenLastCalledWith(null);
  },
};
