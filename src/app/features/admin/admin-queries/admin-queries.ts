import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { QueryStatus } from '../../../core/models/db.models';
import { QueryService } from '../../../core/services/query';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-queries',
  imports: [RouterLink, DatePipe, FormsModule],
  templateUrl: './admin-queries.html',
  styleUrl: './admin-queries.scss'
})
export class AdminQueries {
  private queryService = inject(QueryService);
  private toast = inject(ToastService);

  readonly statusFilter = signal<'All' | QueryStatus>('Pending Review');
  readonly activeReplyId = signal<string | null>(null);
  readonly replyDraft = signal('');

  readonly counts = computed(() => {
    const all = this.queryService.queries();
    return {
      all: all.length,
      pending: all.filter((q) => q.status === 'Pending Review').length,
      resolved: all.filter((q) => q.status === 'Resolved').length
    };
  });

  readonly filteredQueries = computed(() => {
    const filter = this.statusFilter();
    const all = this.queryService.queries();
    if (filter === 'All') return all;
    return all.filter((q) => q.status === filter);
  });

  openReplyBox(queryId: string, existingReply: string | null): void {
    if (this.activeReplyId() === queryId) {
      this.activeReplyId.set(null);
      this.replyDraft.set('');
      return;
    }
    this.activeReplyId.set(queryId);
    this.replyDraft.set(existingReply ?? '');
  }

  submitReply(queryId: string): void {
    const text = this.replyDraft().trim();
    if (!text) {
      this.toast.show('Please enter a reply message.', 'error');
      return;
    }
    this.queryService.replyToQuery(queryId, text);
    this.activeReplyId.set(null);
    this.replyDraft.set('');
    this.toast.show('Reply sent and query marked Resolved.', 'success');
  }
}
