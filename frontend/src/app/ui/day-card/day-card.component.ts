import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import type { DayDto, GroupKind, WorklogDto } from '../../api/api';
import { I18n, TPipe } from '../../i18n/t.pipe';
import { DurationPipe } from '../../shared/duration.pipe';
import { GROUP_COLOR, toBarParts } from '../../shared/colors';
import { dayTitle, dragIds, dragPayload, formatDuration } from '../../shared/worklogs';
import { SourceBarComponent } from '../source-bar/source-bar.component';

export interface DropEvent {
  ids: number[];
  day: string;
}

/**
 * A day of the Month page: number, where it stands (its group: name and tint), its main ticket and the source bar.
 * The ticket line can be dragged to another day, with the day's entries on that ticket. Values and the group come
 * from the backend; `logs` are the day's entries, for dragging. The whole card is one button for the keyboard and
 * screen readers. `info` is missing for the neighbouring months' days, which show only their number.
 */
@Component({
  selector: 'wl-day-card',
  imports: [DurationPipe, SourceBarComponent, TPipe],
  templateUrl: './day-card.component.html',
  styleUrl: './day-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.outside]': '!info()',
    '[class.selected]': 'selected()',
    '[class.drop]': 'dropActive() || dropTarget()',
    '[class.empty]': "group() === 'toFill'",
    '[style.--state]': 'stateColor()',
    '(dragover)': 'onDragOver($event)',
    '(dragleave)': 'dropActive.set(false)',
    '(drop)': 'onDrop($event)',
  },
})
export class DayCardComponent {
  private readonly i18n = inject(I18n);
  readonly day = input.required<string>();
  readonly info = input<DayDto>();
  /** Where the day stands; null on a day with nothing to log. */
  readonly group = input<GroupKind | null>(null);
  readonly logs = input<WorklogDto[]>([]);
  /** Marks the day number. */
  readonly today = input('');
  readonly selected = input(false);
  /** A narrow weekend column: only the number fits. */
  readonly narrow = input(false);
  /** Forces the drop-target look (stories); dragging over a day that takes work sets it too. */
  readonly dropTarget = input(false);
  readonly daySelect = output<string>();
  readonly dropped = output<DropEvent>();

  protected readonly dropActive = signal(false);
  protected readonly dayNumber = computed(() => Number(this.day().slice(8)));
  protected readonly isToday = computed(() => this.day() === this.today());
  protected readonly parts = computed(() => toBarParts(this.info()?.parts ?? []));
  protected readonly stateColor = computed(() => {
    const g = this.group();
    return g ? GROUP_COLOR[g] : this.info() ? 'var(--wl-state-idle)' : null;
  });
  /** i18n key of where the day stands; a day to come says it only once it has something on it. */
  protected readonly tag = computed(() => {
    const g = this.group();
    const entries = this.info()?.entries ?? 0;
    if (!g || (g === 'upcoming' && !entries)) return '';
    return 'group.tag.' + (g === 'toFill' && entries ? 'partial' : g);
  });
  /** HR's label on days that aren't plain workdays ("Szabadság"). */
  protected readonly hrLabel = computed(() => {
    const d = this.info();
    return d && (d.absence || d.expected === 0) ? d.label : '';
  });
  /** The entries the ticket line stands for. */
  protected readonly topLogs = computed(() => {
    const top = this.info()?.top;
    return top ? this.logs().filter((w) => (top.key ? w.issueKey === top.key : w.needsIssue)) : [];
  });
  protected readonly canDrag = computed(() => this.topLogs().some((w) => w.canMove));
  protected readonly ariaLabel = computed(() => {
    const d = this.info();
    const state = this.tag() || 'progress.' + (d?.progress ?? 'free');
    const label = this.i18n.t('timesheet.dayLabel', {
      date: dayTitle(this.day(), this.i18n.lang()),
      logged: formatDuration(d?.logged ?? 0),
      expected: formatDuration(d?.expected ?? 0),
      state: this.i18n.t(state),
    });
    return [label, d?.top?.key, d?.top?.text].filter(Boolean).join(', ');
  });

  protected onDragStart(e: DragEvent) {
    e.dataTransfer?.setData('text/plain', dragPayload(this.topLogs()));
  }

  protected onDragOver(e: DragEvent) {
    if (!this.info()?.acceptsWork) return;
    e.preventDefault(); // allows the drop
    this.dropActive.set(true);
  }

  protected onDrop(e: DragEvent) {
    e.preventDefault();
    this.dropActive.set(false);
    const ids = dragIds(e.dataTransfer?.getData('text/plain') ?? '');
    if (ids.length && this.info()?.acceptsWork) this.dropped.emit({ ids, day: this.day() });
  }
}
