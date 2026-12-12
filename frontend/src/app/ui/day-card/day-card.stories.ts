import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn } from 'storybook/test';
import { sampleMonth } from '../../api/testing/fixtures';
import { logsOn, octDays, octGroups } from '../../api/testing/story-data';
import { DayCardComponent } from './day-card.component';

const day = (d: string, today = '2026-10-30') => ({
  day: d,
  info: octDays.get(d),
  group: octGroups.get(d) ?? null,
  logs: logsOn(d),
  today,
});

const meta: Meta<DayCardComponent> = {
  title: 'UI/Day card',
  component: DayCardComponent,
  args: { ...day('2026-10-05'), daySelect: fn(), dropped: fn() },
  render: (args) => ({
    props: args,
    template: `<wl-day-card style="width: 9rem; height: 7rem" [day]="day" [info]="info" [group]="group" [narrow]="narrow" [logs]="logs" [today]="today" [selected]="selected" [dropTarget]="dropTarget" (daySelect)="daySelect($event)" (dropped)="dropped($event)" />`,
  }),
};
export default meta;
type Story = StoryObj<DayCardComponent>;

export const Workday: Story = {};
export const Draft: Story = { args: day('2026-10-19') };
export const NeedsTicket: Story = { args: day('2026-10-27') };
export const ReadyToSend: Story = { args: { ...day('2026-10-19'), group: 'ready' } };
/** Partly logged: what is left to fill is under the ticket. */
export const NotFull: Story = {
  args: {
    ...day('2026-10-19'),
    group: 'toFill',
    info: { ...octDays.get('2026-10-19')!, logged: 18000, short: 10800, state: 'partial', progress: 'partial' },
  },
};
export const Leave: Story = { args: day('2026-10-09') };
export const Empty: Story = { args: { ...day('2026-10-29'), logs: [] } };
export const Weekend: Story = { args: { ...day('2026-10-04'), narrow: true } };
const emptyNovember = new Map(sampleMonth('2026-11', true).days.map((d) => [d.day, d]));
export const Upcoming: Story = {
  args: { day: '2026-11-03', info: emptyNovember.get('2026-11-03'), group: 'upcoming', logs: [] },
};
export const Today: Story = { args: day('2026-10-30') };
export const Selected: Story = { args: { selected: true } };
export const DropTarget: Story = { args: { dropTarget: true } };
export const OtherMonth: Story = { args: { day: '2026-09-30', info: undefined, logs: [] } };
/** Dragging the ticket line takes the day's entries on that ticket; a day in Tempo has nothing to move. */
export const DragsItsTicket: Story = {
  args: day('2026-10-19'),
  play: async ({ canvas, args }) => {
    const data = new DataTransfer();
    const line = canvas.getByText(args.info!.top!.key!).parentElement!;
    line.dispatchEvent(new DragEvent('dragstart', { dataTransfer: data, bubbles: true }));
    const ids = logsOn('2026-10-19').filter((w) => w.issueKey === args.info!.top!.key);
    await expect(data.getData('text/plain')).toBe('worklogs:' + ids.map((w) => w.id).join(','));
  },
};
export const InTempoStaysPut: Story = {
  args: day('2026-10-05'),
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText(args.info!.top!.key!).parentElement).toHaveAttribute('draggable', 'false');
  },
};
export const Selects: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button'));
    await expect(args.daySelect).toHaveBeenCalledWith('2026-10-05');
  },
};
