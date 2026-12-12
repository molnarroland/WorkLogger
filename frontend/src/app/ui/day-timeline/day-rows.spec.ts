import { sampleChats, sampleMeetings } from '../../api/testing/fixtures';
import { logsOn } from '../../api/testing/story-data';
import { dayRows, evidenceOf } from './day-rows';

const onDay = (day: string) =>
  evidenceOf(
    sampleMeetings('2026-10').meetings.filter((m) => m.day === day),
    sampleChats('2026-10').days.flatMap((d) => (d.day === day ? d.chats : [])),
  );
const ids = (day: string, logs = logsOn(day)) =>
  dayRows(logs, onDay(day)).map((r) => [r.entry?.description ?? null, r.items.map((e) => e.title)]);

describe('dayRows', () => {
  it('puts a meeting beside its own entry, and one without an entry beside the work it overlaps', () => {
    expect(ids('2026-10-27')).toEqual([
      ['Daily standup', ['Daily standup']],
      ['Dashboard filters and saved views', ['Sprint planning']],
      ['Trip planner channel: release questions', []],
      ['Code review', []],
    ]);
  });

  it('puts a chat beside its entry even when it started earlier', () => {
    const chat = ids('2026-10-28').find(([d]) => d === 'Trip planner channel: release questions');
    expect(chat?.[1]).toEqual(['Trip planner']);
  });

  it('keeps what came before the first entry, or a day without entries, in a row of its own', () => {
    expect(ids('2026-10-27', logsOn('2026-10-27').slice(2))[0]).toEqual([null, ['Daily standup', 'Sprint planning']]);
    expect(ids('2026-10-29', [])).toEqual([[null, ['Daily standup', '1:1 with Mira']]]);
    expect(dayRows([], [])).toEqual([]);
  });
});
