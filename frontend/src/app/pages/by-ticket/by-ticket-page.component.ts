import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorClipboardText, phosphorPaperPlaneTilt, phosphorSealCheck } from '@ng-icons/phosphor-icons/regular';
import { SnStatusPage, SnTooltip } from '@spartan-native/desktop-ui';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { I18n, TPipe } from '../../i18n/t.pipe';
import { DurationPipe } from '../../shared/duration.pipe';
import { dayTitle } from '../../shared/worklogs';
import { ShellStore } from '../../state/shell.store';
import { CopyButtonComponent } from '../../ui/copy-button/copy-button.component';
import { TicketGridComponent } from '../../ui/ticket-grid/ticket-grid.component';

/**
 * Log in Tempo: the month's tickets by day, with what is still to log. Send the reviewed entries, or pick a ticket and
 * log it by hand: copy each day's duration and text into Tempo, then tick it off.
 */
@Component({
  selector: 'wl-by-ticket-page',
  imports: [
    SnTooltip,
    CopyButtonComponent,
    DurationPipe,
    HlmBadgeImports,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmTableImports,
    NgIcon,
    SnStatusPage,
    TicketGridComponent,
    TPipe,
  ],
  providers: [provideIcons({ phosphorClipboardText, phosphorPaperPlaneTilt, phosphorSealCheck })],
  templateUrl: './by-ticket-page.component.html',
  styleUrl: './by-ticket-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ByTicketPageComponent {
  protected readonly store = inject(ShellStore);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  /** The picked ticket's key (null: "No issue"); undefined until one is picked. */
  protected readonly chosen = signal<string | null | undefined>(undefined);

  /** The picked ticket, else the first real ticket (not "No issue"), else whatever there is. */
  protected readonly current = computed(() => {
    const groups = this.store.tickets();
    const picked = this.chosen();
    return groups.find((g) => g.key === picked) ?? groups.find((g) => g.key !== null) ?? groups[0] ?? null;
  });
  protected readonly text = computed(() => this.current()?.text ?? '');

  protected title(day: string) {
    return dayTitle(day, this.i18n.lang());
  }

  /** The month's reviewed entries, after asking; days with drafts are left out. */
  protected send() {
    const { from, to } = this.store.range();
    return this.store.sendRange(from, to);
  }

  protected fix() {
    this.router.navigate(['review']);
  }
}
