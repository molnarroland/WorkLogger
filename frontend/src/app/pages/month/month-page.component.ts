import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorCalendarDots, phosphorDotsSixVertical, phosphorPlus } from '@ng-icons/phosphor-icons/regular';
import { SnInspectorImports, SnMenuImports, SnResizable, type SnMenuItem } from '@spartan-native/desktop-ui';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import type { MonthGroupDto, WorklogDto } from '../../api/api';
import { I18n, TPipe } from '../../i18n/t.pipe';
import { DurationPipe } from '../../shared/duration.pipe';
import { toBarParts } from '../../shared/colors';
import { dayTitle, dragPayload, groupOfDay, hm } from '../../shared/worklogs';
import { ShellStore } from '../../state/shell.store';
import type { DropEvent } from '../../ui/day-card/day-card.component';
import { MonthGridComponent } from '../../ui/month-grid/month-grid.component';
import { MonthGroupsComponent } from '../../ui/month-groups/month-groups.component';
import { SOURCE_ICON, provideSourceIcons } from '../../shared/source-icons';
import { SourceLegendComponent } from '../../ui/source-legend/source-legend.component';

/**
 * The month in one page, where the window opens: how many days stand where on their way to Tempo, each group with the
 * button that moves it on, and every day in a calendar tinted the same way. A day opens in the inspector, where its
 * entries can be moved to another day.
 */
@Component({
  selector: 'wl-month-page',
  imports: [
    SnResizable,
    DurationPipe,
    HlmButtonImports,
    HlmDropdownMenuImports,
    MonthGridComponent,
    MonthGroupsComponent,
    NgIcon,
    RouterLink,
    SnInspectorImports,
    SnMenuImports,
    SourceLegendComponent,
    TPipe,
  ],
  providers: [provideSourceIcons(), provideIcons({ phosphorCalendarDots, phosphorDotsSixVertical, phosphorPlus })],
  templateUrl: './month-page.component.html',
  styleUrl: './month-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthPageComponent {
  protected readonly store = inject(ShellStore);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);
  protected readonly selected = signal<string | null>(null);
  protected readonly icon = SOURCE_ICON;
  protected readonly hm = hm;

  protected readonly empty = computed(() => this.store.worklogs().length === 0);
  protected readonly groupOf = computed(() => groupOfDay(this.store.groups()));
  protected readonly allDone = computed(() =>
    this.store.groups().every((g) => g.kind === 'inTempo' || g.kind === 'upcoming'),
  );
  protected readonly parts = computed(() => toBarParts(this.store.summary()?.barParts ?? []));
  /** The month's days in weeks Tempo has in full (their source data can go). */
  protected readonly settled = computed(() => this.store.data()?.settled.length ?? 0);
  protected readonly selectedDay = computed(() => this.store.days().get(this.selected() ?? '') ?? null);
  protected readonly selectedTitle = computed(() => this.dayTitle(this.selected() ?? ''));
  /** The open day's entries (the backend sends them by start time). */
  protected readonly selectedLogs = computed(() => this.store.worklogs().filter((w) => w.day === this.selected()));
  /** Days an entry can move to (the backend's move targets), other than the open one. */
  protected readonly moveTargets = computed(() =>
    [...this.store.days().values()].filter((d) => d.moveTarget && d.day !== this.selected()),
  );

  /** A group's button: Log in Tempo for what is reviewed or there already, else the group's first day. */
  protected act(g: MonthGroupDto) {
    const toTempo = g.kind === 'inTempo' || g.kind === 'ready';
    return this.router.navigate(toTempo ? ['/by-ticket'] : ['/days', g.days[0]]);
  }

  protected toggle(day: string) {
    this.selected.update((s) => (s === day ? null : day));
  }

  protected move(e: DropEvent) {
    return this.store.moveWorklogs(e.ids, e.day);
  }

  protected markReviewed() {
    return this.store.setStatus(
      this.selectedLogs().map((w) => w.id),
      'reviewed',
    );
  }

  protected dayTitle(day: string) {
    return day ? dayTitle(day, this.i18n.lang()) : '';
  }

  protected onDragStart(e: DragEvent, w: WorklogDto) {
    e.dataTransfer?.setData('text/plain', dragPayload([w]));
  }

  /** Right-click on an entry: the same moves as its Move to… menu. */
  protected entryMenu(w: WorklogDto): SnMenuItem[] {
    if (!w.canMove) return [];
    return [
      {
        label: this.i18n.t('timesheet.moveTo'),
        submenu: this.moveTargets().map((t) => ({
          label: this.dayTitle(t.day),
          action: () => this.move({ ids: [w.id], day: t.day }),
        })),
      },
    ];
  }
}
