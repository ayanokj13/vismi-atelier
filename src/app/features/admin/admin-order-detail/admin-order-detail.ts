import { Component, computed, effect, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderStatus } from '../../../core/models/db.models';
import { OrderService } from '../../../core/services/order';
import { QueryService } from '../../../core/services/query';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-order-detail',
  imports: [RouterLink, CurrencyPipe, DatePipe, FormsModule],
  templateUrl: './admin-order-detail.html',
  styleUrl: './admin-order-detail.scss'
})
export class AdminOrderDetail {
  private route = inject(ActivatedRoute);
  private orderService = inject(OrderService);
  private queryService = inject(QueryService);
  private toast = inject(ToastService);

  readonly statuses: OrderStatus[] = ['Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
  readonly orderId = signal('');

  // Editable fulfillment fields
  readonly status = signal<OrderStatus>('Placed');
  readonly estimatedDelivery = signal('');
  readonly deliveryPartner = signal('');
  readonly trackingCode = signal('');

  // Quick reply drafts per query
  readonly replyDrafts = signal<Record<string, string>>({});

  readonly order = computed(() => this.orderService.getOrderById(this.orderId()));
  readonly linkedQueries = computed(() => this.queryService.getQueriesForOrder(this.orderId()));

  constructor() {
    this.route.paramMap.subscribe((params) => {
      this.orderId.set(params.get('id') ?? '');
    });

    effect(() => {
      const o = this.order();
      if (o) {
        this.status.set(o.status);
        this.estimatedDelivery.set(o.estimated_delivery || '');
        this.deliveryPartner.set(o.delivery_partner || '');
        this.trackingCode.set(o.tracking_code || '');
      }
    });
  }

  saveFulfillment(): void {
    const o = this.order();
    if (!o) return;

    this.orderService.updateOrderFulfillment(o.id, {
      status: this.status(),
      estimated_delivery: this.estimatedDelivery().trim() || null,
      delivery_partner: this.deliveryPartner().trim() || null,
      tracking_code: this.trackingCode().trim() || null
    });

    this.toast.show(`Order ${o.order_code} fulfillment details saved.`, 'success');
  }

  setReplyDraft(queryId: string, text: string): void {
    this.replyDrafts.update((m) => ({ ...m, [queryId]: text }));
  }

  sendReply(queryId: string): void {
    const reply = (this.replyDrafts()[queryId] || '').trim();
    if (!reply) {
      this.toast.show('Enter a reply before sending.', 'error');
      return;
    }
    this.queryService.replyToQuery(queryId, reply);
    this.setReplyDraft(queryId, '');
    this.toast.show('Reply sent and query marked Resolved.', 'success');
  }
}
