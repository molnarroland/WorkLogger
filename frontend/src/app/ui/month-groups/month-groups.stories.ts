import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn } from 'storybook/test';
import { oct } from '../../api/testing/story-data';
import { MonthGroupsComponent } from './month-groups.component';

const meta: Meta<MonthGroupsComponent> = {
  title: 'UI/Month groups',
  component: MonthGroupsComponent,
  args: { groups: oct.groups, act: fn() },
};
export default meta;
type Story = StoryObj<MonthGroupsComponent>;

export const October: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add the ticket' }));
    await expect(args.act).toHaveBeenCalledWith(oct.groups.find((g) => g.kind === 'noTicket'));
  },
};
/** The middle of a month with a day of every kind. */
export const EveryGroup: Story = {
  args: {
    groups: [
      { kind: 'inTempo', days: ['2026-10-01', '2026-10-02', '2026-10-05', '2026-10-06'], seconds: 115200 },
      { kind: 'ready', days: ['2026-10-07', '2026-10-08'], seconds: 57600 },
      { kind: 'drafts', days: ['2026-10-12'], seconds: 28800 },
      { kind: 'noTicket', days: ['2026-10-13'], seconds: 5400 },
      { kind: 'toFill', days: ['2026-10-14', '2026-10-15'], seconds: 39600 },
      { kind: 'upcoming', days: ['2026-10-16', '2026-10-19', '2026-10-20', '2026-10-21'], seconds: 115200 },
    ],
  },
};
export const Hungarian: Story = { ...EveryGroup, parameters: { lang: 'hu' } };
export const Dark: Story = { ...EveryGroup, globals: { scheme: 'dark' } };
