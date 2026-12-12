import type { ChatDayDto, Focus, MeetingDto, WorklogDto } from '../../api/api';

/** A meeting or chat collected for a day. */
export interface EvidenceItem {
  id: string;
  kind: 'meeting' | 'chat';
  title: string;
  from: string;
  to: string;
  seconds: number;
  /** Messages in a chat. */
  count: number;
  issueKey: string | null;
  skipped: boolean;
  /** A meeting that should have an entry and has none (the backend decides). */
  unlogged: boolean;
  /** Where it shows in full: the Meetings or Chats page, on its day. */
  focus: Focus;
}

/** An entry with what was collected for its stretch of the day; `entry` is null for what came before the first one. */
export interface DayRow {
  entry: WorklogDto | null;
  items: EvidenceItem[];
}

const time = (iso: string) => new Date(iso).getTime();

/** The day's meetings and chats as one list, in time order. */
export function evidenceOf(meetings: readonly MeetingDto[], chats: readonly ChatDayDto[]): EvidenceItem[] {
  return [
    ...meetings.map((m): EvidenceItem => ({
      id: m.id,
      kind: 'meeting',
      title: m.title,
      from: m.start,
      to: m.end,
      seconds: m.seconds,
      count: 0,
      issueKey: m.issueKey,
      skipped: m.skipped || m.skippedByKeyword,
      unlogged: m.unlogged,
      focus: { pane: 'meetings', day: m.day, id: m.id },
    })),
    ...chats.map((c): EvidenceItem => ({
      id: c.id,
      kind: 'chat',
      title: c.name,
      from: c.first,
      to: c.last,
      seconds: c.activeSeconds,
      count: c.count,
      issueKey: c.issueKey,
      skipped: false,
      unlogged: false,
      focus: { pane: 'chats', day: c.day, id: c.id },
    })),
  ].sort((a, b) => time(a.from) - time(b.from));
}

/**
 * Lays the evidence beside the entries: a meeting or chat goes to the entry made from it, any other to the last entry
 * that starts before it (or at the same time).
 */
export function dayRows(logs: readonly WorklogDto[], items: readonly EvidenceItem[]): DayRow[] {
  const before: DayRow = { entry: null, items: [] };
  const rows = logs.map((entry): DayRow => ({ entry, items: [] }));
  for (const e of items) {
    const own = rows.find((r) => r.entry?.focus?.pane === e.focus.pane && r.entry.focus.id === e.id);
    const around = rows.filter((r) => time(r.entry!.start) <= time(e.from)).at(-1);
    (own ?? around ?? before).items.push(e);
  }
  return before.items.length ? [before, ...rows] : rows;
}
