import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { DayDto, GroupKind, WorklogDto } from '../../api/api';
import { I18n } from '../../i18n/t.pipe';
import { parseDay } from '../../shared/worklogs';
import { DayCardComponent, type DropEvent } from '../day-card/day-card.component';

/**
 * Seven columns, Monday first, the weekend's narrow unless it has work or should have some. The weeks share the height
 * the window has left; one with only such a weekend or the neighbouring months' days in it stays low.
 * `weeks` is the month's grid as the backend lays it out (MonthDto.weeks).
 */
@Component({
  selector: 'wl-month-grid',
  imports: [DayCardComponent],
  templateUrl: './month-grid.component.html',
  styleUrl: './month-grid.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthGridComponent {
  private readonly i18n = inject(I18n);
  readonly weeks = input.required<string[][]>();
  readonly days = input.required<Map<string, DayDto>>();
  readonly worklogs = input<WorklogDto[]>([]);
  /** Each day's group (MonthDto.groups); days with nothing to log have none. */
  readonly groups = input<Map<string, GroupKind>>(new Map());
  readonly today = input('');
  readonly selected = input<string | null>(null);
  readonly daySelect = output<string>();
  readonly dropped = output<DropEvent>();

  protected readonly logsByDay = computed(() => {
    const by = new Map<string, WorklogDto[]>();
    for (const w of this.worklogs()) by.set(w.day, [...(by.get(w.day) ?? []), w]);
    return by;
  });
  /** Saturday's and Sunday's columns with no time logged or expected on any of their days. */
  protected readonly narrow = computed(() =>
    Array.from({ length: 7 }, (_, i) => {
      const info = this.weeks().map((week) => this.days().get(week[i]));
      return i >= 5 && info.every((d) => !d || (!d.expected && !d.entries));
    }),
  );
  protected readonly columns = computed(() =>
    this.narrow()
      .map((n) => (n ? '2.5rem' : 'minmax(0, 1fr)'))
      .join(' '),
  );
  protected readonly rows = computed(() =>
    this.weeks()
      .map((week) => week.some((day, i) => !this.narrow()[i] && this.days().has(day)))
      .map((full) => (full ? 'minmax(5.25rem, auto)' : '2.25rem'))
      .join(' '),
  );
  protected readonly weekdays = computed(() => {
    const f = new Intl.DateTimeFormat(this.i18n.lang(), { weekday: 'short' });
    return (this.weeks()[0] ?? []).map((d) => f.format(parseDay(d)));
  });
}
