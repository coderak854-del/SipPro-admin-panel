import React, { useState, useEffect } from 'react';
import { Package, Layers, ShoppingCart, Users, TrendingUp, TrendingDown, Loader2, MessageSquare, Star } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, onSnapshot, query, orderBy, limit, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Product, Category, Order, User, Review } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ElementType;
  trend?: { value: number; isUp: boolean };
  color: string;
}

function StatCard({ label, value, icon: Icon, trend, color }: StatCardProps) {
  return (
    <div className="p-6 rounded-2xl bg-zinc-900 border border-white/5 shadow-sm hover:border-white/10 transition-all duration-300">
      <div className="flex items-start justify-between mb-4">
        <div className={cn("p-3 rounded-xl", color)}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        {trend && (
          <div className={cn(
            "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full",
            trend.isUp ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"
          )}>
            {trend.isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {trend.value}%
          </div>
        )}
      </div>
      <div>
        <p className="text-zinc-500 text-sm font-medium mb-1">{label}</p>
        <h3 className="text-2xl font-bold text-white tracking-tight">{value}</h3>
      </div>
    </div>
  );
}

export function Dashboard() {
  const [stats, setStats] = useState([
    { label: 'Total Products', value: 0, icon: Package, color: 'bg-indigo-500' },
    { label: 'Total Categories', value: 0, icon: Layers, color: 'bg-emerald-500' },
    { label: 'Total Orders', value: 0, icon: ShoppingCart, color: 'bg-amber-500' },
    { label: 'Total Users', value: 0, icon: Users, color: 'bg-rose-500' },
  ]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([]);
  const [recentReviews, setRecentReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribes: (() => void)[] = [];

    // Reviews
    const reviewsQuery = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(5));
    unsubscribes.push(onSnapshot(reviewsQuery, (snapshot) => {
      const reviews = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Review[];
      console.log("⭐ Recent Reviews:", reviews);
      setRecentReviews(reviews);
    }, (error) => console.error("Dashboard reviews listener error:", error)));

    // Products Count
    unsubscribes.push(onSnapshot(collection(db, 'products'), (snapshot) => {
      setStats(prev => prev.map(s => s.label === 'Total Products' ? { ...s, value: snapshot.size } : s));
    }, (error) => console.error("Dashboard products listener error:", error)));

    // Categories Count
    unsubscribes.push(onSnapshot(collection(db, 'categories'), (snapshot) => {
      setStats(prev => prev.map(s => s.label === 'Total Categories' ? { ...s, value: snapshot.size } : s));
    }, (error) => console.error("Dashboard categories listener error:", error)));

    // Orders Count & Recent Orders
    const ordersQuery = query(collection(db, 'all_orders'), orderBy('createdAt', 'desc'), limit(5));
    unsubscribes.push(onSnapshot(collection(db, 'all_orders'), (snapshot) => {
      setStats(prev => prev.map(s => s.label === 'Total Orders' ? { ...s, value: snapshot.size } : s));
    }, (error) => console.error("Dashboard orders count listener error:", error)));

    unsubscribes.push(onSnapshot(ordersQuery, (snapshot) => {
      const orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Order[];
      setRecentOrders(orders);
    }, (error) => console.error("Dashboard recent orders listener error:", error)));

    // Users Count
    unsubscribes.push(onSnapshot(collection(db, 'users'), (snapshot) => {
      setStats(prev => prev.map(s => s.label === 'Total Users' ? { ...s, value: snapshot.size } : s));
    }, (error) => console.error("Dashboard users listener error:", error)));

    // Low Stock Products
    const lowStockQuery = query(collection(db, 'products'), where('stock', '<=', 10), limit(5));
    unsubscribes.push(onSnapshot(lowStockQuery, (snapshot) => {
      const products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Product[];
      setLowStockProducts(products);
      setLoading(false);
    }, (error) => console.error("Dashboard low stock listener error:", error)));

    return () => unsubscribes.forEach(unsub => unsub());
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-80px)]">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Dashboard Overview</h2>
        <p className="text-zinc-500 text-sm md:text-base">Welcome back, Akash. Here's what's happening today.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {stats.map((stat) => (
          <StatCard 
            key={stat.label} 
            label={stat.label}
            value={stat.value}
            icon={stat.icon}
            color={stat.color}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-zinc-900 border border-white/5">
          <h3 className="text-lg font-bold text-white mb-6">Recent Orders</h3>
          <div className="space-y-4">
            {recentOrders.length > 0 ? (
              recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/5">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500 font-bold text-xs">
                      #{order.id?.slice(-4)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{order.userName}</p>
                      <p className="text-xs text-zinc-500 truncate">{order.items.length} items • ${order.total.toFixed(2)}</p>
                    </div>
                  </div>
                  <div className={cn(
                    "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex-shrink-0",
                    order.status === 'delivered' ? "bg-emerald-500/10 text-emerald-500" :
                    order.status === 'pending' ? "bg-amber-500/10 text-amber-500" :
                    "bg-zinc-500/10 text-zinc-500"
                  )}>
                    {order.status}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-zinc-500 text-sm text-center py-4">No recent orders</p>
            )}
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-zinc-900 border border-white/5">
          <h3 className="text-lg font-bold text-white mb-6">Recent Reviews</h3>
          <div className="space-y-4">
            {recentReviews.length > 0 ? (
              recentReviews.map((review) => (
                <div key={review.id} className="p-4 rounded-xl bg-white/5 border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400">
                        <Users className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">{review.userName}</h4>
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (
                            <Star 
                              key={i} 
                              className={cn(
                                "w-2.5 h-2.5",
                                i < review.rating ? "text-amber-500 fill-amber-500" : "text-zinc-700"
                              )} 
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] text-zinc-500">{new Date(review.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs text-zinc-400 line-clamp-2 italic">"{review.comment}"</p>
                  {review.productName && (
                    <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                      <div className="w-6 h-6 rounded bg-zinc-800 overflow-hidden">
                        {review.productImage && <img src={review.productImage} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <span className="text-[10px] text-zinc-500 truncate font-medium">on {review.productName}</span>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <p className="text-zinc-500 text-sm text-center py-4">No recent reviews</p>
            )}
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-zinc-900 border border-white/5 lg:col-span-2">
          <h3 className="text-lg font-bold text-white mb-6">Low Stock Products</h3>
          <div className="space-y-4">
            {lowStockProducts.length > 0 ? (
              lowStockProducts.map((product) => (
                <div key={product.id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/5">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center flex-shrink-0">
                      {product.images?.[0] ? (
                        <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover rounded-lg" />
                      ) : (
                        <Package className="w-5 h-5 text-zinc-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{product.name}</p>
                      <p className="text-xs text-rose-500 font-medium truncate">Only {product.stock} left</p>
                    </div>
                  </div>
                  <button className="text-xs font-medium text-indigo-500 hover:text-indigo-400 flex-shrink-0 ml-2">
                    Restock
                  </button>
                </div>
              ))
            ) : (
              <p className="text-zinc-500 text-sm text-center py-4">All products are well stocked</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
