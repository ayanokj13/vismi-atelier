import { Injectable, signal } from '@angular/core';

export interface ToastMessage {
  text: string;
  type: 'info' | 'success' | 'error';
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toast = signal<ToastMessage | null>(null);
  private timer: ReturnType<typeof setTimeout> | null = null;

  show(text: string, type: 'info' | 'success' | 'error' = 'info'): void {
    this.toast.set({ text, type });
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.toast.set(null), 3200);
  }

  dismiss(): void {
    this.toast.set(null);
  }
}
