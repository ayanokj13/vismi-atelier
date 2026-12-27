import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CartItem, Product } from '../models/db.models';
import { Supabase } from './supabase';
import { Auth } from './auth';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class Cart {
  private supabase = inject(Supabase).client;
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(ToastService);

  readonly items = signal<CartItem[]>([]);

  readonly itemCount = computed(() =>
    this.items().reduce((sum, item) => sum + item.quantity, 0)
  );

  readonly subtotal = computed(() =>
    this.items().reduce((sum, item) => sum + (item.product?.price ?? 0) * item.quantity, 0)
  );

  constructor() {
    this.auth.onProfileChange((profile) => {
      if (profile) {
        this.loadCart();
      } else {
        this.items.set([]);
      }
    });

    this.auth.registerPendingActionHandler(async (action) => {
      await this.executeCartAdd(action.product, action.size, action.quantity);
      if (action.type === 'buy') {
        this.router.navigate(['/cart']);
      }
    });
  }

  async loadCart(): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId) {
      this.items.set([]);
      return;
    }

    const { data, error } = await this.supabase
      .from('cart_items')
      .select('*, product:products(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error) {
      this.toast.show(`Could not load bag: ${error.message}`, 'error');
      return;
    }

    const mapped = (data || []).map((row: any) => ({
      ...row,
      product: row.product
        ? {
            ...row.product,
            price: Number(row.product.price),
            highlights: Array.isArray(row.product.highlights) ? row.product.highlights : [],
            images: Array.isArray(row.product.images) ? row.product.images : []
          }
        : undefined
    })) as CartItem[];

    this.items.set(mapped);
  }

  async addToCart(product: Product, size = 'M', quantity = 1): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.auth.openAuthModal(undefined, { type: 'add', product, size, quantity });
      return;
    }
    await this.executeCartAdd(product, size, quantity);
  }

  async buyNow(product: Product, size = 'M', quantity = 1): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.auth.openAuthModal('/cart', { type: 'buy', product, size, quantity });
      return;
    }
    await this.executeCartAdd(product, size, quantity);
    this.router.navigate(['/cart']);
  }

  async updateQuantity(cartItemId: string, delta: number): Promise<void> {
    const item = this.items().find((i) => i.id === cartItemId);
    if (!item) return;

    const maxStock = item.product?.stock_qty ?? 99;
    const nextQty = Math.min(maxStock, item.quantity + delta);

    if (nextQty <= 0) {
      await this.removeItem(cartItemId);
      return;
    }

    const { error } = await this.supabase
      .from('cart_items')
      .update({ quantity: nextQty })
      .eq('id', cartItemId);

    if (error) {
      this.toast.show(`Could not update quantity: ${error.message}`, 'error');
      return;
    }

    this.items.update((list) =>
      list.map((i) => (i.id === cartItemId ? { ...i, quantity: nextQty } : i))
    );
  }

  async removeItem(cartItemId: string): Promise<void> {
    const { error } = await this.supabase.from('cart_items').delete().eq('id', cartItemId);
    if (error) {
      this.toast.show(`Could not remove item: ${error.message}`, 'error');
      return;
    }

    this.items.update((list) => list.filter((i) => i.id !== cartItemId));
    this.toast.show('Item removed from your bag.');
  }

  async clearCart(): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId) return;

    await this.supabase.from('cart_items').delete().eq('user_id', userId);
    this.items.set([]);
  }

  private async executeCartAdd(product: Product, size: string, quantity: number): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId) return;

    const existing = this.items().find(
      (i) => i.product_id === product.id && (i.size ?? 'M') === size
    );

    if (existing) {
      const nextQty = Math.min(product.stock_qty, existing.quantity + quantity);
      const { error } = await this.supabase
        .from('cart_items')
        .update({ quantity: nextQty })
        .eq('id', existing.id);

      if (error) {
        this.toast.show(`Could not update bag: ${error.message}`, 'error');
        return;
      }

      this.items.update((list) =>
        list.map((i) => (i.id === existing.id ? { ...i, quantity: nextQty } : i))
      );
    } else {
      const { data, error } = await this.supabase
        .from('cart_items')
        .insert({
          user_id: userId,
          product_id: product.id,
          quantity: Math.min(product.stock_qty, quantity),
          size
        })
        .select('*')
        .single();

      if (error || !data) {
        this.toast.show(`Could not add to bag: ${error?.message || 'Error'}`, 'error');
        return;
      }

      this.items.update((list) => [...list, { ...(data as CartItem), product }]);
    }

    this.toast.show(`Added "${product.name}" (${size}) to your bag.`, 'success');
  }
}
