import { Injectable, inject, signal } from '@angular/core';
import { OrderQuery } from '../models/db.models';
import { Supabase } from './supabase';
import { Auth } from './auth';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class QueryService {
  private supabase = inject(Supabase).client;
  private auth = inject(Auth);
  private toast = inject(ToastService);

  readonly queries = signal<OrderQuery[]>([]);

  constructor() {
    this.auth.onProfileChange((profile) => {
      if (profile) {
        this.loadQueries();
      } else {
        this.queries.set([]);
      }
    });
  }

  async loadQueries(): Promise<void> {
    const { data, error } = await this.supabase
      .from('order_queries')
      .select('*, order:orders(order_code), customer:profiles(full_name)')
      .order('created_at', { ascending: false });

    if (error) {
      this.toast.show(`Could not load queries: ${error.message}`, 'error');
      return;
    }

    const mapped = (data || []).map((row: any) => ({
      id: row.id,
      order_id: row.order_id,
      user_id: row.user_id,
      message: row.message,
      admin_reply: row.admin_reply,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
      order_code: row.order?.order_code || row.order_id,
      customer_name: row.customer?.full_name || 'Customer'
    })) as OrderQuery[];

    this.queries.set(mapped);
  }

  getQueriesForOrder(orderId: string): OrderQuery[] {
    return this.queries().filter((q) => q.order_id === orderId);
  }

  async submitQuery(params: {
    orderId: string;
    orderCode: string;
    userId: string;
    customerName: string;
    message: string;
  }): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('order_queries')
      .insert({
        order_id: params.orderId,
        user_id: params.userId,
        message: params.message
      })
      .select('*')
      .single();

    if (error || !data) {
      this.toast.show(`Could not submit query: ${error?.message || 'Error'}`, 'error');
      return false;
    }

    this.queries.update((list) => [
      {
        ...(data as OrderQuery),
        order_code: params.orderCode,
        customer_name: params.customerName
      },
      ...list
    ]);
    return true;
  }

  async replyToQuery(queryId: string, replyText: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('order_queries')
      .update({
        admin_reply: replyText,
        status: 'Resolved'
      })
      .eq('id', queryId)
      .select('updated_at')
      .single();

    if (error) {
      this.toast.show(`Reply failed: ${error.message}`, 'error');
      return false;
    }

    this.queries.update((list) =>
      list.map((q) =>
        q.id === queryId
          ? {
              ...q,
              admin_reply: replyText,
              status: 'Resolved',
              updated_at: data?.updated_at || new Date().toISOString()
            }
          : q
      )
    );
    return true;
  }
}
