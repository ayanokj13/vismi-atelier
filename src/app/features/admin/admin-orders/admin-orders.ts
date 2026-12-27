import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OrderStatus } from '../../../core/models/db.models';
import { OrderService } from '../../../core/services/order';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-orders',
  imports: [RouterLink, CurrencyPipe, DatePipe, FormsModule],
  templateUrl: './admin-orders.html',
  styleUrl: './admin-orders.scss'
})
export class AdminOrders {
  private orderService = inject(OrderService);
  private toast = inject(ToastService);

  readonly statuses: OrderStatus[] = ['Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
  readonly statusFilter = signal<'All' | OrderStatus>('All');
  readonly searchQuery = signal('');

  readonly stats = computed(() => {
    const all = this.orderService.orders();
    return {
      total: all.length,
      active: all.filter((o) => !['Delivered', 'Cancelled'].includes(o.status)).length,
      delivered: all.filter((o) => o.status === 'Delivered').length,
      cancelled: all.filter((o) => o.status === 'Cancelled').length
    };
  });

  readonly filteredOrders = computed(() => {
    const filter = this.statusFilter();
    const q = this.searchQuery().trim().toLowerCase();

    return this.orderService.orders().filter((o) => {
      if (filter !== 'All' && o.status !== filter) return false;
      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        (o.customer?.full_name ?? '').toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        (o.tracking_code ?? '').toLowerCase().includes(q)
      );
    });
  });

  onStatusChange(orderId: string, orderCode: string, status: OrderStatus): void {
    this.orderService.updateOrderFulfillment(orderId, { status });
    this.toast.show(`${orderCode} updated to ${status}.`, 'success');
  }

  onDateChange(orderId: string, orderCode: string, dateValue: string): void {
    this.orderService.updateOrderFulfillment(orderId, {
      estimated_delivery: dateValue || null
    });
    this.toast.show(`Estimated delivery date updated for ${orderCode}.`, 'success');
  }
}
