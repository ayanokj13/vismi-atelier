import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { adminGuard } from './core/guards/admin-guard';
import { Landing } from './features/store/landing/landing';
import { Products } from './features/store/products/products';
import { ProductDetail } from './features/store/product-detail/product-detail';
import { Cart as CartPage } from './features/store/cart/cart';
import { TrackOrders } from './features/store/track-orders/track-orders';
import { AdminLayout } from './features/admin/admin-layout/admin-layout';
import { AdminOrders } from './features/admin/admin-orders/admin-orders';
import { AdminOrderDetail } from './features/admin/admin-order-detail/admin-order-detail';
import { AdminQueries } from './features/admin/admin-queries/admin-queries';
import { AdminProductPortal } from './features/admin/admin-product-portal/admin-product-portal';

export const routes: Routes = [
  { path: '', component: Landing },
  { path: 'products', component: Products },
  { path: 'products/:slug', component: ProductDetail },
  { path: 'cart', component: CartPage, canActivate: [authGuard] },
  { path: 'orders', component: TrackOrders, canActivate: [authGuard] },
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [adminGuard],
    children: [
      { path: '', redirectTo: 'orders', pathMatch: 'full' },
      { path: 'orders', component: AdminOrders },
      { path: 'orders/:id', component: AdminOrderDetail },
      { path: 'queries', component: AdminQueries },
      { path: 'products', component: AdminProductPortal }
    ]
  },
  { path: '**', redirectTo: '' }
];
