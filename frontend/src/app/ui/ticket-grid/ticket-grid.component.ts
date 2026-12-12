import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorCheck } from '@ng-icons/phosphor-icons/regular';
import type { DayDto, TicketDayDto, TicketGroupDto } from '../../api/api';
import { I18n, TPipe } from '../../i18n/t.pipe';
import { DurationPipe } from '../../shared/duration.pipe';
import { dayTitle, parseDay } from '../../shared/worklogs';

/**
 * The month as Tempo will get it: a row per ticket, a column per day with work or a target, and in each cell the
 * hours still to log or a tick when they are in Tempo. A row's heading (or a click anywhere on it) picks the ticket.
 */
@Component({
  selector: 'wl-ticket-grid',
  imports: [DurationPipe, NgIcon, TPipe],
  providers: [provideIcons({ phosphorCheck })],
  templateUrl: './ticket-grid.component.html',
  styleUrl: './ticket-grid.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketGridComponent {
  private readonly i18n = inject(I18n);

  readonly tickets = input.required<readonly TicketGroupDto[]>();
  /** The month's days. */
  readonly days = input.required<readonly DayDto[]>();
  /** The month's time not in Tempo yet, and all of it (seconds). */
  readonly toLog = input.required<number>();
  readonly logged = input.required<number>();
  /** The picked ticket's key (null: "No issue"); undefined for none. */
  readonly selected = input<string | null>();
  readonly pick = output<string | null>();

  protected readonly columns = computed(() =>
    this.days()
      .filter((d) => d.expected > 0 || d.logged > 0)
      .map((d) => {
        const date = parseDay(d.day);
        return {
          day: d.day,
          number: date.getDate(),
          title: dayTitle(d.day, this.i18n.lang()),
          monday: date.getDay() === 1,
          logged: d.logged,
          late: d.state === 'empty' || d.state === 'partial',
        };
      }),
  );
  protected readonly rows = computed(() =>
    this.tickets().map((ticket) => ({
      ticket,
      byDay: new Map<string, TicketDayDto>(ticket.days.map((d) => [d.day, d])),
    })),
  );

  private readonly format = computed(() => new Intl.NumberFormat(this.i18n.lang(), { maximumFractionDigits: 2 }));

  /** 26100 → "7.25": short enough for a day's column. */
  protected hours(seconds: number) {
    return this.format().format(seconds / 3600);
  }
}
