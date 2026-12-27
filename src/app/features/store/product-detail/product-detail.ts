import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProductService } from '../../../core/services/product';
import { Cart } from '../../../core/services/cart';
import { ProductCard } from '../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-product-detail',
  imports: [RouterLink, CurrencyPipe, DatePipe, ProductCard],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.scss'
})
export class ProductDetail {
  private route = inject(ActivatedRoute);
  private productService = inject(ProductService);
  private cart = inject(Cart);

  readonly sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  readonly slug = signal('');
  readonly activeImageIndex = signal(0);
  readonly selectedSize = signal('M');

  constructor() {
    this.route.paramMap.subscribe((params) => {
      this.slug.set(params.get('slug') ?? '');
      this.activeImageIndex.set(0);
      this.selectedSize.set('M');
    });
  }

  readonly product = computed(() => this.productService.getBySlug(this.slug()));

  readonly similarProducts = computed(() => {
    const p = this.product();
    return p ? this.productService.getSimilar(p) : [];
  });

  readonly reviews = computed(() => {
    const p = this.product();
    return p ? this.productService.getReviewsForProduct(p.id) : [];
  });

  readonly averageRating = computed(() => {
    const list = this.reviews();
    if (!list.length) return 0;
    const sum = list.reduce((acc, r) => acc + r.rating, 0);
    return Math.round((sum / list.length) * 10) / 10;
  });

  addToCart(): void {
    const p = this.product();
    if (p) this.cart.addToCart(p, this.selectedSize(), 1);
  }

  buyNow(): void {
    const p = this.product();
    if (p) this.cart.buyNow(p, this.selectedSize(), 1);
  }
}
