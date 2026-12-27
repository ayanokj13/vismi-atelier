export type UserRole = 'customer' | 'admin';
export type OrderStatus = 'Placed' | 'Packed' | 'Shipped' | 'Delivered' | 'Cancelled';
export type QueryStatus = 'Pending Review' | 'Resolved';

export interface ShippingAddress {
  line1?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  shipping_address: ShippingAddress;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  highlights: string[];
  price: number;
  category: string;
  images: string[];
  stock_qty: number;
  is_live: boolean;
  created_at: string;
}

export interface CartItem {
  id: string;
  user_id: string;
  product_id: string;
  quantity: number;
  size: string | null;
  created_at: string;
  product?: Product;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  quantity: number;
  size: string | null;
  price_at_purchase: number;
  product?: Pick<Product, 'id' | 'name' | 'slug' | 'images'>;
}

export interface Order {
  id: string;
  order_code: string;
  user_id: string;
  total_amount: number;
  status: OrderStatus;
  estimated_delivery: string | null;
  delivery_partner: string | null;
  tracking_code: string | null;
  shipping_address: ShippingAddress;
  phone: string;
  created_at: string;
  items?: OrderItem[];
  customer?: Pick<Profile, 'full_name' | 'email' | 'phone'>;
}

export interface OrderQuery {
  id: string;
  order_id: string;
  user_id: string;
  message: string;
  admin_reply: string | null;
  status: QueryStatus;
  created_at: string;
  updated_at: string;
  order_code?: string;
  customer_name?: string;
}

export interface ProductReview {
  id: string;
  order_id: string;
  product_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer_name?: string;
}

export interface PendingCartAction {
  type: 'add' | 'buy';
  product: Product;
  size: string;
  quantity: number;
}
