import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../../core/services/auth';
import { Cart as CartService } from '../../../core/services/cart';
import { OrderService } from '../../../core/services/order';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-cart',
  imports: [RouterLink, CurrencyPipe, FormsModule],
  templateUrl: './cart.html',
  styleUrl: './cart.scss'
})
export class Cart {
  readonly cart = inject(CartService);
  private auth = inject(Auth);
  private orderService = inject(OrderService);
  private router = inject(Router);
  private toast = inject(ToastService);

  readonly checkoutOpen = signal(false);

  // Pre-filled from profile when opening checkout
  readonly fullName = signal('');
  readonly phone = signal('');
  readonly line1 = signal('');
  readonly city = signal('');
  readonly state = signal('');
  readonly pincode = signal('');

  openCheckout(): void {
    const profile = this.auth.profile();
    if (profile) {
      this.fullName.set(profile.full_name || '');
      this.phone.set(profile.phone || '');
      this.line1.set(profile.shipping_address?.line1 || '');
      this.city.set(profile.shipping_address?.city || '');
      this.state.set(profile.shipping_address?.state || '');
      this.pincode.set(profile.shipping_address?.pincode || '');
    }
    this.checkoutOpen.set(true);
  }

    async placeOrder(): Promise<void> {
    const profile = this.auth.profile();
    if (!profile) return;

    const cleanPhone = this.phone().replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      this.toast.show('Please enter a valid 10-digit mobile number for courier updates.', 'error');
      return;
    }

    if (!this.fullName().trim() || !this.line1().trim() || !this.city().trim() || !this.pincode().trim()) {
      this.toast.show('Please complete all required shipping fields.', 'error');
      return;
    }

    const address = {
      line1: this.line1().trim(),
      city: this.city().trim(),
      state: this.state().trim(),
      pincode: this.pincode().trim()
    };

    await this.auth.updateContactDetails(this.fullName().trim(), cleanPhone, address);

    const order = await this.orderService.placeOrder({
      userId: profile.id,
      customerName: this.fullName().trim(),
      customerEmail: profile.email,
      phone: cleanPhone,
      address,
      cartItems: this.cart.items(),
      totalAmount: this.cart.subtotal()
    });

    if (!order) return;

    await this.cart.clearCart();
    this.checkoutOpen.set(false);
    this.toast.show(`Order ${order.order_code} placed successfully!`, 'success');
    this.router.navigate(['/orders']);
  }
}
