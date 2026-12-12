import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, model, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  phosphorArrowUpRight,
  phosphorGitCommit,
  phosphorListMagnifyingGlass,
  phosphorWarning,
} from '@ng-icons/phosphor-icons/regular';
import { SnTooltip } from '@spartan-native/desktop-ui';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import type { ChatDayDto, Focus, IssueOptionDto, MeetingDto, WorklogDto } from '../../api/api';
import { TPipe } from '../../i18n/t.pipe';
import { NO_TICKET_COLOR, SOURCE_COLOR } from '../../shared/colors';
import { DurationPipe } from '../../shared/duration.pipe';
import { SOURCE_ICON, provideSourceIcons } from '../../shared/source-icons';
import { hm } from '../../shared/worklogs';
import { dayRows, evidenceOf } from './day-rows';

/** How many ticket suggestions an entry without a ticket shows; the picker has the rest. */
const SUGGESTIONS = 3;

/**
 * One day, in time order: what happened (its meetings, chats and commits) beside the entry that goes to Tempo for
 * it, so a meeting no entry covers shows where its time went. What blocks Tempo is fixed in place: an entry without a
 * ticket gets suggestions and a ticket field, a draft its comment, filled in with its description until you write
 * your own. Fields commit on Enter or when they lose focus. An entry's heading selects it, for the inspector.
 */
@Component({
  selector: 'wl-day-timeline',
  imports: [DurationPipe, HlmBadgeImports, HlmButtonImports, HlmInputImports, NgIcon, SnTooltip, TPipe],
  providers: [
    provideSourceIcons(),
    provideIcons({ phosphorArrowUpRight, phosphorGitCommit, phosphorListMagnifyingGlass, phosphorWarning }),
  ],
  templateUrl: './day-timeline.component.html',
  styleUrl: './day-timeline.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DayTimelineComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** The day's entries, by start time. */
  readonly logs = input.required<readonly WorklogDto[]>();
  readonly meetings = input<readonly MeetingDto[]>([]);
  readonly chats = input<readonly ChatDayDto[]>([]);
  /** The tickets to offer an entry without one (Api.issueOptions). */
  readonly options = input<readonly IssueOptionDto[]>([]);
  /** The pages that are switched on (ids): a meeting or chat can be opened when its page is one of them. */
  readonly panes = input<readonly string[]>([]);
  /** Whether a ticket in "What happened" can be used for something (`use`); else it is plain text. */
  readonly canUse = input(false);
  readonly selected = model<number | null>(null);

  readonly issue = output<{ id: number; key: string }>();
  readonly comment = output<{ id: number; comment: string }>();
  /** "Choose…": the host opens the ticket picker for the entry. */
  readonly chooseIssue = output<WorklogDto>();
  readonly showCommits = output<WorklogDto>();
  /** Use a meeting's or chat's ticket for whatever the page is fixing. */
  readonly use = output<string>();
  /** Make the missing entry of a meeting (its id). */
  readonly logMeeting = output<string>();
  /** Open a meeting or chat on its page, narrowed to its day. */
  readonly open = output<Focus>();

  protected readonly rows = computed(() => dayRows(this.logs(), evidenceOf(this.meetings(), this.chats())));
  protected readonly icon = SOURCE_ICON;
  protected readonly hm = hm;

  /** Moves to the first field that is still empty: an entry's ticket, or its comment. */
  focusFirst(field: 'ticket' | 'comment') {
    const fields = [...this.host.nativeElement.querySelectorAll<HTMLInputElement>(`input.${field}`)];
    const el = fields.find((f) => !f.value.trim());
    el?.focus();
    el?.scrollIntoView({ block: 'nearest' });
  }

  /** Planned in Tempo first, then the day's and the project period's tickets. */
  protected suggestions(w: WorklogDto): string[] {
    const likely = this.options()
      .filter((o) => o.origin === 'plan' || o.origin === 'day' || o.origin === 'period')
      .map((o) => o.key);
    return [...new Set([...(w.planIssue ? [w.planIssue] : []), ...likely])].slice(0, SUGGESTIONS);
  }

  protected color(w: WorklogDto) {
    return w.needsIssue ? NO_TICKET_COLOR : SOURCE_COLOR[w.source];
  }

  protected toggle(w: WorklogDto) {
    this.selected.set(this.selected() === w.id ? null : w.id);
  }

  protected setIssue(w: WorklogDto, el: HTMLInputElement) {
    const key = el.value.trim(); // the backend normalises it
    if (key) this.issue.emit({ id: w.id, key });
  }

  /** Emptied, the field goes back to what Tempo would get. */
  protected setComment(w: WorklogDto, el: HTMLInputElement) {
    const comment = el.value.trim();
    if (!comment) el.value = w.tempoText;
    else if (comment !== w.comment) this.comment.emit({ id: w.id, comment });
  }

  protected commit(e: Event) {
    (e.target as HTMLInputElement).blur();
  }
}
