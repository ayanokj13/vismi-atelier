import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Product } from '../../../core/models/db.models';
import { ProductService } from '../../../core/services/product';
import { ToastService } from '../../../core/services/toast.service';
import { ProductCard } from '../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-admin-product-portal',
  imports: [CurrencyPipe, FormsModule, ProductCard],
  templateUrl: './admin-product-portal.html',
  styleUrl: './admin-product-portal.scss'
})
export class AdminProductPortal {
  readonly productService = inject(ProductService);
  private toast = inject(ToastService);

  readonly presetCategories = [
    'Dresses',
    'Sets',
    'Outerwear',
    'Kurtas & Kurtis',
    'Co-ord Sets',
    'Anarkalis',
    'Ethnic Dresses',
    'Crochet Tops',
    'Pipe Cleaner Creations',
    'Baby Clothes'
  ];

  // Form fields
  readonly editingId = signal<string | null>(null);
  readonly name = signal('');
  readonly slug = signal('');
  readonly category = signal('Dresses');
  readonly price = signal<number | null>(null);
  readonly stockQty = signal<number>(10);
  readonly description = signal('');
  readonly highlightInput = signal('');
  readonly highlights = signal<string[]>([]);
  readonly images = signal<string[]>([]);
  readonly imageUrlInput = signal('');

  // Live Preview Modal state
  readonly previewOpen = signal(false);

  readonly previewProduct = computed<Product>(() => ({
    id: this.editingId() || 'preview-temp',
    name: this.name().trim() || 'Untitled Garment',
    slug: this.slug().trim() || this.slugify(this.name()),
    description: this.description().trim() || 'Product description will appear here.',
    highlights: this.highlights(),
    price: Number(this.price() || 0),
    category: this.category(),
    images: this.images(),
    stock_qty: Number(this.stockQty() || 0),
    is_live: true,
    created_at: new Date().toISOString()
  }));

  onNameChange(val: string): void {
    this.name.set(val);
    if (!this.editingId()) {
      this.slug.set(this.slugify(val));
    }
  }

  addHighlight(): void {
    const point = this.highlightInput().trim();
    if (!point) return;
    this.highlights.update((list) => [...list, point]);
    this.highlightInput.set('');
  }

  removeHighlight(index: number): void {
    this.highlights.update((list) => list.filter((_, i) => i !== index));
  }

  async onFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (!files?.length) return;

    for (const file of Array.from(files)) {
      if (file.size > 5 * 1024 * 1024) {
        this.toast.show(`${file.name} exceeds 5 MB limit.`, 'error');
        continue;
      }
      const publicUrl = await this.productService.uploadProductImage(file);
      if (publicUrl) {
        this.images.update((list) => [...list, publicUrl]);
      }
    }

    input.value = '';
  }

  addImageUrl(): void {
    const url = this.imageUrlInput().trim();
    if (!url) return;
    this.images.update((list) => [...list, url]);
    this.imageUrlInput.set('');
  }

  removeImage(index: number): void {
    this.images.update((list) => list.filter((_, i) => i !== index));
  }

  makeCoverImage(index: number): void {
    if (index === 0) return;
    this.images.update((list) => {
      const copy = [...list];
      const [picked] = copy.splice(index, 1);
      return [picked, ...copy];
    });
  }

  openPreview(): void {
    if (!this.name().trim()) {
      this.toast.show('Enter a product name to preview.', 'error');
      return;
    }
    this.previewOpen.set(true);
  }

  async saveProduct(publishLive: boolean): Promise<void> {
    const cleanName = this.name().trim();
    const cleanSlug = (this.slug().trim() || this.slugify(cleanName)).toLowerCase();
    const numPrice = Number(this.price());

    if (!cleanName || !cleanSlug || !this.category() || !Number.isFinite(numPrice) || numPrice <= 0) {
      this.toast.show('Please fill in Product Name, Category, and a valid Price.', 'error');
      return;
    }

    const saved = await this.productService.saveProduct({
      id: this.editingId() || undefined,
      name: cleanName,
      slug: cleanSlug,
      description: this.description().trim() || null,
      highlights: this.highlights(),
      price: numPrice,
      category: this.category(),
      images: this.images(),
      stock_qty: Math.max(0, Number(this.stockQty() || 0)),
      is_live: publishLive
    });

    if (!saved) return;

    this.previewOpen.set(false);
    this.resetForm();
    this.toast.show(
      publishLive
        ? `"${saved.name}" is now LIVE on the storefront!`
        : `"${saved.name}" saved as Draft.`,
      'success'
    );
  }

  editProduct(p: Product): void {
    this.editingId.set(p.id);
    this.name.set(p.name);
    this.slug.set(p.slug);
    this.category.set(p.category);
    this.price.set(p.price);
    this.stockQty.set(p.stock_qty);
    this.description.set(p.description || '');
    this.highlights.set([...p.highlights]);
    this.images.set([...p.images]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async toggleVisibility(p: Product): Promise<void> {
    const wasLive = p.is_live;
    await this.productService.toggleLive(p.id);
    this.toast.show(`"${p.name}" is now ${wasLive ? 'Hidden (Draft)' : 'Live'}.`);
  }

  async deleteProduct(p: Product): Promise<void> {
    if (!confirm(`Delete "${p.name}" from the catalogue?`)) return;
    const deleted = await this.productService.deleteProduct(p.id);
    if (!deleted) return;
    if (this.editingId() === p.id) this.resetForm();
    this.toast.show(`"${p.name}" deleted.`);
  }

  resetForm(): void {
    this.editingId.set(null);
    this.name.set('');
    this.slug.set('');
    this.category.set('Dresses');
    this.price.set(null);
    this.stockQty.set(10);
    this.description.set('');
    this.highlightInput.set('');
    this.highlights.set([]);
    this.images.set([]);
    this.imageUrlInput.set('');
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
}
