import type { Meta, StoryObj } from '@storybook/angular-vite';
import { fn } from 'storybook/test';
import { oct, octDays, octGroups } from '../../api/testing/story-data';
import { MonthGridComponent } from './month-grid.component';

const meta: Meta<MonthGridComponent> = {
  title: 'UI/Month grid',
  component: MonthGridComponent,
  args: {
    weeks: oct.weeks,
    days: octDays,
    groups: octGroups,
    worklogs: oct.worklogs,
    today: '2026-10-30',
    selected: null,
    daySelect: fn(),
    dropped: fn(),
  },
};
export default meta;
type Story = StoryObj<MonthGridComponent>;

export const October: Story = {};
export const DaySelected: Story = { args: { selected: '2026-10-14' } };
/** A Saturday to make up for a bridge day: that column is as wide as the workdays. */
export const WorkingSaturday: Story = {
  args: { days: new Map([...octDays, ['2026-10-10', { ...octDays.get('2026-10-29')!, day: '2026-10-10' }]]) },
};
export const Hungarian: Story = { parameters: { lang: 'hu' } };
