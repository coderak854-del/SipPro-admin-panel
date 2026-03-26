export interface Product {
  id?: string;
  name: string;
  price: number;
  discount?: number;
  category: string;
  images: string[];
  description: string;
  stock: number;
  isTrending?: boolean;
  isBestSeller?: boolean;
  createdAt: string;
}

export interface Category {
  id?: string;
  name: string;
  icon: string;
  createdAt: string;
}

export interface Banner {
  id?: string;
  title: string;
  subtitle?: string;
  image: string;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id?: string;
  userId: string;
  userName: string;
  userAddress: string;
  name?: string;
  phone?: string;
  address?: string;
  user?: {
    name: string;
    phone?: string;
    address?: string;
  };
  items: OrderItem[];
  total: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  createdAt: string;
}

export interface User {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'user';
  createdAt: string;
}

export interface Settings {
  appName: string;
  bannerAutoRotation: boolean;
  deliveryCharges: number;
  discountSettings: string;
}

export interface Coupon {
  id?: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount?: number;
  expiryDate: string;
  isActive: boolean;
  createdAt: string;
}

export interface Review {
  id?: string;
  productId: string;
  productName: string;
  productImage: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}
