import { Component, inject, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Product } from '../../../core/models/db.models';
import { Cart } from '../../../core/services/cart';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, CurrencyPipe],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss'
})
export class ProductCard {
  readonly product = input.required<Product>();
  readonly cart = inject(Cart);

  onAddToCart(event: Event): void {
    event.stopPropagation();
    this.cart.addToCart(this.product());
  }

  onBuyNow(event: Event): void {
    event.stopPropagation();
    this.cart.buyNow(this.product());
  }
}
