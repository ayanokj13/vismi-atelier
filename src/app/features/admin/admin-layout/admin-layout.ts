import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../../../core/services/auth';
import { QueryService } from '../../../core/services/query';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss'
})
export class AdminLayout {
  readonly auth = inject(Auth);
  private queryService = inject(QueryService);

  readonly pendingQueryCount = computed(
    () => this.queryService.queries().filter((q) => q.status === 'Pending Review').length
  );
}
