import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Order, OrderStatus } from '../../../core/models/db.models';
import { Auth } from '../../../core/services/auth';
import { OrderService } from '../../../core/services/order';
import { QueryService } from '../../../core/services/query';
import { ProductService } from '../../../core/services/product';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-track-orders',
  imports: [RouterLink, CurrencyPipe, DatePipe, FormsModule],
  templateUrl: './track-orders.html',
  styleUrl: './track-orders.scss'
})
export class TrackOrders {
  private auth = inject(Auth);
  private orderService = inject(OrderService);
  private queryService = inject(QueryService);
  private productService = inject(ProductService);
  private toast = inject(ToastService);

  readonly steps: OrderStatus[] = ['Placed', 'Packed', 'Shipped', 'Delivered'];

  readonly queryDrafts = signal<Record<string, string>>({});
  readonly openQueryOrderId = signal<string | null>(null);

  // Per-item review drafts keyed by `${orderId}_${productId}`
  readonly reviewRatings = signal<Record<string, number>>({});
  readonly reviewComments = signal<Record<string, string>>({});

  readonly myOrders = computed(() => {
    const userId = this.auth.profile()?.id;
    if (!userId) return [];
    return this.orderService.orders().filter((o) => o.user_id === userId);
  });

  stepIndex(status: OrderStatus): number {
    return this.steps.indexOf(status);
  }

  canReview(order: Order): boolean {
    return order.status === 'Delivered' || order.status === 'Cancelled';
  }

  getQueries(orderId: string) {
    return this.queryService.getQueriesForOrder(orderId);
  }

  toggleQuerySection(orderId: string): void {
    this.openQueryOrderId.update((curr) => (curr === orderId ? null : orderId));
  }

  setQueryDraft(orderId: string, value: string): void {
    this.queryDrafts.update((map) => ({ ...map, [orderId]: value }));
  }

  submitQuery(order: Order): void {
    const profile = this.auth.profile();
    const message = (this.queryDrafts()[order.id] || '').trim();
    if (!profile || !message) {
      this.toast.show('Please enter your question before submitting.', 'error');
      return;
    }

    this.queryService.submitQuery({
      orderId: order.id,
      orderCode: order.order_code,
      userId: profile.id,
      customerName: profile.full_name || profile.email,
      message
    });

    this.setQueryDraft(order.id, '');
    this.toast.show(`Query submitted for ${order.order_code}.`, 'success');
  }

  copyTracking(code: string): void {
    navigator.clipboard?.writeText(code);
    this.toast.show(`Tracking code ${code} copied.`);
  }

  reviewKey(orderId: string, productId: string): string {
    return `${orderId}_${productId}`;
  }

  hasReviewed(orderId: string, productId: string | null): boolean {
    const userId = this.auth.profile()?.id;
    if (!userId || !productId) return true;
    return this.productService.hasReviewed(orderId, productId, userId);
  }

  getRating(orderId: string, productId: string): number {
    return this.reviewRatings()[this.reviewKey(orderId, productId)] ?? 5;
  }

  setRating(orderId: string, productId: string, rating: number): void {
    const key = this.reviewKey(orderId, productId);
    this.reviewRatings.update((map) => ({ ...map, [key]: rating }));
  }

  setComment(orderId: string, productId: string, comment: string): void {
    const key = this.reviewKey(orderId, productId);
    this.reviewComments.update((map) => ({ ...map, [key]: comment }));
  }

  submitReview(order: Order, productId: string | null): void {
    const profile = this.auth.profile();
    if (!profile || !productId) return;

    const key = this.reviewKey(order.id, productId);
    const rating = this.reviewRatings()[key] ?? 5;
    const comment = (this.reviewComments()[key] || '').trim();

    this.productService.addReview({
      order_id: order.id,
      product_id: productId,
      user_id: profile.id,
      rating,
      comment: comment || null,
      reviewer_name: profile.full_name || 'Verified Customer'
    });

    this.toast.show('Thank you! Your review has been published.', 'success');
  }
}
