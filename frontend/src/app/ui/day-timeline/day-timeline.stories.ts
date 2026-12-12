import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn } from 'storybook/test';
import { sampleChats, sampleMeetings } from '../../api/testing/fixtures';
import { logsOn } from '../../api/testing/story-data';
import { DayTimelineComponent } from './day-timeline.component';

const on = (day: string) => ({
  logs: logsOn(day),
  meetings: sampleMeetings('2026-10').meetings.filter((m) => m.day === day),
  chats: sampleChats('2026-10').days.flatMap((d) => (d.day === day ? d.chats : [])),
});

const meta: Meta<DayTimelineComponent> = {
  title: 'UI/Day timeline',
  component: DayTimelineComponent,
  args: {
    ...on('2026-10-27'),
    options: [],
    panes: ['meetings', 'chats'],
    canUse: true,
    selected: null,
    issue: fn(),
    comment: fn(),
    chooseIssue: fn(),
    showCommits: fn(),
    use: fn(),
    logMeeting: fn(),
    open: fn(),
    selectedChange: fn(),
  },
  render: (args) => ({
    props: args,
    template: `<wl-day-timeline style="padding: 1rem; max-width: 64rem" [logs]="logs" [meetings]="meetings" [chats]="chats"
      [options]="options" [panes]="panes" [canUse]="canUse" [(selected)]="selected" (selectedChange)="selectedChange($event)"
      (issue)="issue($event)" (comment)="comment($event)" (chooseIssue)="chooseIssue($event)" (showCommits)="showCommits($event)"
      (use)="use($event)" (logMeeting)="logMeeting($event)" (open)="open($event)" />`,
  }),
};
export default meta;
type Story = StoryObj<DayTimelineComponent>;

/** The 27th: a manual entry without a ticket, and a sprint planning no entry covers. */
export const NeedsTicket: Story = {};
/** A day in Tempo is closed: its design review has no entry, and none is offered. */
export const InTempo: Story = {
  args: { ...on('2026-10-14'), canUse: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Design review: booking flow')).toBeVisible();
    await expect(canvas.queryByText('No entry for it')).toBeNull();
  },
};
export const Selected: Story = { args: { selected: logsOn('2026-10-27')[1].id } };
export const NoEntries: Story = { args: on('2026-10-29') };
export const Hungarian: Story = { parameters: { lang: 'hu' } };
export const Dark: Story = { globals: { scheme: 'dark' } };
export const Narrow: Story = {
  render: (args) => ({
    props: args,
    template: `<wl-day-timeline style="width: 30rem; padding: 1rem" [logs]="logs" [meetings]="meetings" [chats]="chats" [panes]="panes" />`,
  }),
};

const untagged = logsOn('2026-10-27').find((w) => !w.issueKey)!;

export const TypeATicket: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Ticket for Code review' }), 'proj-123{Enter}');
    await expect(args.issue).toHaveBeenCalledWith({ id: untagged.id, key: 'proj-123' }); // the backend normalises keys
  },
};

/** The day's own tickets are offered; one used earlier in the month is left to the picker. */
export const PickASuggestion: Story = {
  args: {
    options: (['day', 'recent'] as const).map((origin, i) => ({
      key: ['NOVA-58', 'ORB-227'][i],
      summary: '',
      origin,
      day: '2026-10-27',
      uses: 1,
      status: '',
      description: '',
      account: '',
      accountName: '',
    })),
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.queryByRole('button', { name: 'Log Code review to ORB-227' })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Log Code review to NOVA-58' }));
    await expect(args.issue).toHaveBeenCalledWith({ id: untagged.id, key: 'NOVA-58' });
  },
};

/** A draft's comment starts as its description; only a change is saved, and an emptied field goes back. */
export const EditAComment: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const field = canvas.getByRole('textbox', { name: 'Tempo comment for Daily standup' });
    await expect(field).toHaveValue('Daily standup');
    await userEvent.clear(field);
    await userEvent.tab();
    await expect(field).toHaveValue('Daily standup');
    await expect(args.comment).not.toHaveBeenCalled();
    await userEvent.clear(field);
    await userEvent.type(field, 'Standup with the team{Enter}');
    await expect(args.comment).toHaveBeenCalledWith({
      id: logsOn('2026-10-27')[0].id,
      comment: 'Standup with the team',
    });
  },
};

export const SelectAnEntry: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^TEAM-12\s+Daily standup$/ }));
    await expect(args.selectedChange).toHaveBeenCalledWith(logsOn('2026-10-27')[0].id);
  },
};

export const LogAMissedMeeting: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Log 1h: Sprint planning' }));
    await expect(args.logMeeting).toHaveBeenCalledWith('2026-10-27-planning');
  },
};

export const UseAMeetingsTicket: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Use TEAM-7' }));
    await expect(args.use).toHaveBeenCalledWith('TEAM-7');
  },
};

/** Each meeting and chat opens on its page, narrowed to its day. */
export const OpenOnItsPage: Story = {
  args: on('2026-10-28'),
  play: async ({ canvas, userEvent, args }) => {
    const day = '2026-10-28';
    await userEvent.click(canvas.getByRole('button', { name: 'Show Mira Lindqvist in Chats' }));
    await expect(args.open).toHaveBeenCalledWith({ pane: 'chats', day, id: `${day}|dm/mira` });
    await userEvent.click(canvas.getByRole('button', { name: 'Show Daily standup in Meetings' }));
    await expect(args.open).toHaveBeenCalledWith({ pane: 'meetings', day, id: `${day}-standup` });
  },
};
