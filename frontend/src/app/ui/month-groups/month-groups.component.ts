import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import type { GroupKind, MonthGroupDto } from '../../api/api';
import { I18n, TPipe } from '../../i18n/t.pipe';
import { GROUP_COLOR } from '../../shared/colors';
import { formatDuration, parseDay } from '../../shared/worklogs';

/** What to do first: what keeps days out of Tempo, then the drafts, then sending. Its button is the filled one. */
const FIRST: GroupKind[] = ['noTicket', 'toFill', 'drafts', 'ready'];

/**
 * Where the month stands: a bar and a column per group of days (MonthDto.groups), as wide as the group has days,
 * each with its time and the button that moves its days on.
 */
@Component({
  selector: 'wl-month-groups',
  imports: [HlmButtonImports, TPipe],
  templateUrl: './month-groups.component.html',
  styleUrl: './month-groups.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthGroupsComponent {
  private readonly i18n = inject(I18n);
  readonly groups = input.required<MonthGroupDto[]>();
  /** A group's button was pressed. */
  readonly act = output<MonthGroupDto>();

  protected readonly color = GROUP_COLOR;
  protected readonly first = computed(() => FIRST.find((k) => this.groups().some((g) => g.kind === k)) ?? null);

  /** "Oct 29, Oct 30 · 16h still to log": up to three days by date, then the time. */
  protected detail(g: MonthGroupDto): string {
    const fmt = new Intl.DateTimeFormat(this.i18n.lang(), { month: 'short', day: 'numeric' });
    const days = g.days.length <= 3 ? g.days.map((d) => fmt.format(parseDay(d))).join(', ') + ' · ' : '';
    return days + this.i18n.t('group.detail.' + g.kind, { d: formatDuration(g.seconds) });
  }
}
