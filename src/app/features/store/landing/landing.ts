import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../../core/services/product';
import { ProductCard } from '../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, ProductCard],
  templateUrl: './landing.html',
  styleUrl: './landing.scss'
})
export class Landing {
  private productService = inject(ProductService);

  readonly activeCategory = signal<string>('All');
  readonly categories = this.productService.categories;

  readonly collectionCards = [
    {
      name: 'Dresses',
      image:
        'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=700&q=80'
    },
    {
      name: 'Sets',
      image:
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=700&q=80'
    },
    {
      name: 'Outerwear',
      image:
        'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=700&q=80'
    }
  ];

  readonly filteredProducts = computed(() => {
    const filter = this.activeCategory();
    const live = this.productService.liveProducts();
    if (filter === 'All') return live;
    return live.filter((p) => p.category.toLowerCase() === filter.toLowerCase());
  });
}
