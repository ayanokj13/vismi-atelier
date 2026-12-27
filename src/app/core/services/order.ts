import { Injectable, inject, signal } from '@angular/core';
import { CartItem, Order, OrderStatus, ShippingAddress } from '../models/db.models';
import { Supabase } from './supabase';
import { Auth } from './auth';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private supabase = inject(Supabase).client;
  private auth = inject(Auth);
  private toast = inject(ToastService);

  readonly orders = signal<Order[]>([]);
  readonly loading = signal(false);

  constructor() {
    this.auth.onProfileChange((profile) => {
      if (profile) {
        this.loadOrders();
      } else {
        this.orders.set([]);
      }
    });
  }

  async loadOrders(): Promise<void> {
    this.loading.set(true);
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .select(
          `
          *,
          customer:profiles(full_name, email, phone),
          items:order_items(
            *,
            product:products(id, name, slug, images)
          )
        `
        )
        .order('created_at', { ascending: false });

      if (error) {
        this.toast.show(`Could not load orders: ${error.message}`, 'error');
        return;
      }

      const mapped = (data || []).map((o: any) => ({
        ...o,
        total_amount: Number(o.total_amount),
        items: (o.items || []).map((i: any) => ({
          ...i,
          price_at_purchase: Number(i.price_at_purchase)
        }))
      })) as Order[];

      this.orders.set(mapped);
    } finally {
      this.loading.set(false);
    }
  }

  getOrderById(id: string): Order | undefined {
    return this.orders().find((o) => o.id === id);
  }

  async placeOrder(params: {
    userId: string;
    customerName: string;
    customerEmail: string;
    phone: string;
    address: ShippingAddress;
    cartItems: CartItem[];
    totalAmount: number;
  }): Promise<Order | null> {
    const { data: orderData, error: orderError } = await this.supabase
      .from('orders')
      .insert({
        user_id: params.userId,
        total_amount: params.totalAmount,
        status: 'Placed',
        shipping_address: params.address,
        phone: params.phone
      })
      .select('*')
      .single();

    if (orderError || !orderData) {
      this.toast.show(`Checkout failed: ${orderError?.message || 'Error'}`, 'error');
      return null;
    }

    const itemRows = params.cartItems.map((ci) => ({
      order_id: orderData.id,
      product_id: ci.product_id,
      quantity: ci.quantity,
      size: ci.size,
      price_at_purchase: ci.product?.price ?? 0
    }));

    const { error: itemsError } = await this.supabase.from('order_items').insert(itemRows);
    if (itemsError) {
      this.toast.show(`Order items failed: ${itemsError.message}`, 'error');
      return null;
    }

    await this.loadOrders();
    return this.getOrderById(orderData.id) ?? (orderData as Order);
  }

  async updateOrderFulfillment(
    orderId: string,
    patch: {
      status?: OrderStatus;
      estimated_delivery?: string | null;
      delivery_partner?: string | null;
      tracking_code?: string | null;
    }
  ): Promise<boolean> {
    const { error } = await this.supabase.from('orders').update(patch).eq('id', orderId);
    if (error) {
      this.toast.show(`Update failed: ${error.message}`, 'error');
      return false;
    }

    this.orders.update((list) =>
      list.map((o) => (o.id === orderId ? { ...o, ...patch } : o))
    );
    return true;
  }
}
