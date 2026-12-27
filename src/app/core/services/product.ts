import { Injectable, computed, inject, signal } from '@angular/core';
import { Product, ProductReview } from '../models/db.models';
import { Supabase } from './supabase';
import { Auth } from './auth';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private supabase = inject(Supabase).client;
  private auth = inject(Auth);
  private toast = inject(ToastService);

  readonly allProducts = signal<Product[]>([]);
  readonly reviews = signal<ProductReview[]>([]);
  readonly loading = signal(false);

  readonly liveProducts = computed(() =>
    this.allProducts().filter((p) => p.is_live)
  );

  readonly categories = computed(() => {
    const set = new Set(this.liveProducts().map((p) => p.category));
    return Array.from(set);
  });

  constructor() {
    this.loadProducts();
    this.loadReviews();

    // Reload products on auth changes so Admins immediately see draft items
    this.auth.onProfileChange(() => {
      this.loadProducts();
    });
  }

  async loadProducts(): Promise<void> {
    this.loading.set(true);
    try {
      const { data, error } = await this.supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        this.toast.show(`Could not load products: ${error.message}`, 'error');
        return;
      }

      const normalized = (data || []).map((row) => ({
        ...row,
        price: Number(row.price),
        highlights: Array.isArray(row.highlights) ? row.highlights : [],
        images: Array.isArray(row.images) ? row.images : []
      })) as Product[];

      this.allProducts.set(normalized);
    } finally {
      this.loading.set(false);
    }
  }

  async loadReviews(): Promise<void> {
    const { data, error } = await this.supabase
      .from('product_reviews')
      .select('*, reviewer:profiles(full_name)')
      .order('created_at', { ascending: false });

    if (error) return;

    const mapped = (data || []).map((row: any) => ({
      id: row.id,
      order_id: row.order_id,
      product_id: row.product_id,
      user_id: row.user_id,
      rating: row.rating,
      comment: row.comment,
      created_at: row.created_at,
      reviewer_name: row.reviewer?.full_name || 'Verified Customer'
    })) as ProductReview[];

    this.reviews.set(mapped);
  }

  getBySlug(slug: string): Product | undefined {
    return this.liveProducts().find((p) => p.slug === slug);
  }

  getSimilar(product: Product): Product[] {
    return this.liveProducts()
      .filter((p) => p.id !== product.id && p.category === product.category)
      .slice(0, 4);
  }

  getReviewsForProduct(productId: string): ProductReview[] {
    return this.reviews().filter((r) => r.product_id === productId);
  }

  hasReviewed(orderId: string, productId: string, userId: string): boolean {
    return this.reviews().some(
      (r) => r.order_id === orderId && r.product_id === productId && r.user_id === userId
    );
  }

  async addReview(review: Omit<ProductReview, 'id' | 'created_at'>): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('product_reviews')
      .insert({
        order_id: review.order_id,
        product_id: review.product_id,
        user_id: review.user_id,
        rating: review.rating,
        comment: review.comment
      })
      .select('*')
      .single();

    if (error) {
      this.toast.show(`Could not submit review: ${error.message}`, 'error');
      return false;
    }

    this.reviews.update((list) => [
      {
        ...(data as ProductReview),
        reviewer_name: review.reviewer_name || 'Verified Customer'
      },
      ...list
    ]);
    return true;
  }

  async uploadProductImage(file: File): Promise<string | null> {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const filePath = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error } = await this.supabase.storage
      .from('product-images')
      .upload(filePath, file, { upsert: false });

    if (error) {
      this.toast.show(`Image upload failed: ${error.message}`, 'error');
      return null;
    }

    const { data } = this.supabase.storage.from('product-images').getPublicUrl(filePath);
    return data.publicUrl;
  }

  async saveProduct(
    payload: Omit<Product, 'id' | 'created_at'> & { id?: string }
  ): Promise<Product | null> {
    const record = {
      name: payload.name,
      slug: payload.slug,
      description: payload.description,
      highlights: payload.highlights,
      price: payload.price,
      category: payload.category,
      images: payload.images,
      stock_qty: payload.stock_qty,
      is_live: payload.is_live
    };

    const query = payload.id
      ? this.supabase.from('products').update(record).eq('id', payload.id).select('*').single()
      : this.supabase.from('products').insert(record).select('*').single();

    const { data, error } = await query;

    if (error || !data) {
      this.toast.show(`Could not save product: ${error?.message || 'Unknown error'}`, 'error');
      return null;
    }

    const saved: Product = {
      ...data,
      price: Number(data.price),
      highlights: Array.isArray(data.highlights) ? data.highlights : [],
      images: Array.isArray(data.images) ? data.images : []
    };

    this.allProducts.update((list) => {
      const idx = list.findIndex((p) => p.id === saved.id);
      if (idx >= 0) {
        const copy = [...list];
        copy[idx] = saved;
        return copy;
      }
      return [saved, ...list];
    });

    return saved;
  }

  async toggleLive(productId: string): Promise<void> {
    const target = this.allProducts().find((p) => p.id === productId);
    if (!target) return;

    const nextState = !target.is_live;
    const { error } = await this.supabase
      .from('products')
      .update({ is_live: nextState })
      .eq('id', productId);

    if (error) {
      this.toast.show(`Could not update visibility: ${error.message}`, 'error');
      return;
    }

    this.allProducts.update((list) =>
      list.map((p) => (p.id === productId ? { ...p, is_live: nextState } : p))
    );
  }

  async deleteProduct(productId: string): Promise<boolean> {
    const { error } = await this.supabase.from('products').delete().eq('id', productId);
    if (error) {
      this.toast.show(`Could not delete product: ${error.message}`, 'error');
      return false;
    }

    this.allProducts.update((list) => list.filter((p) => p.id !== productId));
    return true;
  }
}
