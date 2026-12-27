import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ProductService } from '../../../core/services/product';
import { ProductCard } from '../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-products',
  imports: [FormsModule, ProductCard],
  templateUrl: './products.html',
  styleUrl: './products.scss'
})
export class Products {
  private productService = inject(ProductService);
  private route = inject(ActivatedRoute);

  readonly categories = this.productService.categories;
  readonly selectedCategory = signal('All');
  readonly searchQuery = signal('');
  readonly sortBy = signal<'newest' | 'price-asc' | 'price-desc'>('newest');

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      const cat = params.get('category');
      this.selectedCategory.set(cat || 'All');
    });
  }

  readonly filteredProducts = computed(() => {
    const cat = this.selectedCategory();
    const q = this.searchQuery().trim().toLowerCase();
    const sort = this.sortBy();

    let list = this.productService.liveProducts();

    if (cat !== 'All') {
      list = list.filter((p) => p.category.toLowerCase() === cat.toLowerCase());
    }

    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }

    const sorted = [...list];
    if (sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));

    return sorted;
  });
}
