import React, { useState, useEffect } from 'react';
import { Search, Filter, Eye, Check, Clock, Truck, X, ChevronDown, Package, Loader2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, onSnapshot, updateDoc, doc, query, orderBy } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Order } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const statusColors: Record<Order['status'], string> = {
  pending: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  processing: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20',
  shipped: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  delivered: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  cancelled: 'bg-rose-500/10 text-rose-500 border-rose-500/20',
};

const statusIcons: Record<Order['status'], React.ElementType> = {
  pending: Clock,
  processing: Truck,
  shipped: Truck,
  delivered: Check,
  cancelled: X,
};

export function OrderManagement() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'all_orders'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ordersData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Order[];
      setOrders(ordersData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'all_orders');
    });

    return () => unsubscribe();
  }, []);

  const updateStatus = async (orderId: string, newStatus: Order['status']) => {
    try {
      await updateDoc(doc(db, 'all_orders', orderId), { status: newStatus });
      if (selectedOrder?.id === orderId) {
        setSelectedOrder({ ...selectedOrder, status: newStatus });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `all_orders/${orderId}`);
    }
  };

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8">
      <div className="flex flex-col gap-1 md:gap-2">
        <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Order Management</h2>
        <p className="text-zinc-500 text-sm md:text-base">Track and manage customer orders in real-time.</p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
          <input 
            type="text" 
            placeholder="Search orders by ID or customer name..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-emerald-500/50 transition-all"
          />
        </div>
        <button className="p-3 bg-zinc-900 border border-white/5 rounded-xl text-zinc-400 hover:text-white transition-all flex items-center justify-center">
          <Filter className="w-5 h-5" />
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        </div>
      ) : (
        <div className="bg-zinc-900 border border-white/5 rounded-2xl overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white/5 border-b border-white/5">
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Order ID</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Customer</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Phone</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Total</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.filter(o => o.id?.toLowerCase().includes(searchQuery.toLowerCase()) || o.userName.toLowerCase().includes(searchQuery.toLowerCase())).map((order) => (
                  <tr key={order.id} className="hover:bg-white/5 transition-all group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-bold text-white">{order.id}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col min-w-[150px]">
                        <span className="text-sm font-bold text-white truncate">{order.userName}</span>
                        <span className="text-xs text-zinc-500 truncate max-w-[150px]">{order.userAddress}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-zinc-400">{order.phone || order.user?.phone || "N/A"}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-bold text-white">${order.total.toFixed(2)}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className={cn(
                        "inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold",
                        statusColors[order.status]
                      )}>
                        {React.createElement(statusIcons[order.status] || Package, { className: "w-3 h-3" })}
                        {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-zinc-400">{new Date(order.createdAt).toLocaleDateString()}</span>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button 
                        onClick={() => setSelectedOrder(order)}
                        className="p-2 text-zinc-500 hover:text-white transition-all"
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-white/5">
            {orders.filter(o => o.id?.toLowerCase().includes(searchQuery.toLowerCase()) || o.userName.toLowerCase().includes(searchQuery.toLowerCase())).map((order) => (
              <div key={order.id} className="p-4 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-500 mb-1">{order.id}</p>
                    <h4 className="text-sm font-bold text-white truncate">{order.userName}</h4>
                    <p className="text-xs text-zinc-400 mt-0.5">{order.phone || order.user?.phone || "No Phone"}</p>
                    <p className="text-[10px] text-zinc-500 truncate mt-0.5">{order.userAddress}</p>
                  </div>
                  <div className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider",
                    statusColors[order.status]
                  )}>
                    {React.createElement(statusIcons[order.status] || Package, { className: "w-2.5 h-2.5" })}
                    {order.status}
                  </div>
                </div>
                
                <div className="flex items-center justify-between pt-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Total Amount</span>
                    <span className="text-lg font-black text-white">${order.total.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Date</p>
                      <p className="text-xs font-bold text-white">{new Date(order.createdAt).toLocaleDateString()}</p>
                    </div>
                    <button 
                      onClick={() => setSelectedOrder(order)}
                      className="p-2 bg-white/5 rounded-lg text-zinc-400 hover:text-white"
                    >
                      <Eye className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full h-full sm:h-auto sm:max-w-2xl bg-zinc-950 border-0 sm:border border-white/10 rounded-none sm:rounded-3xl overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-white/10 flex items-center justify-between sticky top-0 bg-zinc-950 z-10">
              <h3 className="text-xl font-bold text-white">Order Details: {selectedOrder.id}</h3>
              <button onClick={() => setSelectedOrder(null)} className="p-2 text-zinc-500 hover:text-white transition-all">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Customer Info</h4>
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-1">
                    <p className="text-sm font-bold text-white">Name: {selectedOrder.name || selectedOrder.user?.name || selectedOrder.userName || "No Name"}</p>
                    <p className="text-xs text-zinc-400">Phone: {selectedOrder.phone || selectedOrder.user?.phone || "No Phone"}</p>
                    <p className="text-xs text-zinc-400 leading-relaxed">Address: {selectedOrder.address || selectedOrder.user?.address || selectedOrder.userAddress || "No Address"}</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Order Status</h4>
                  <div className="relative">
                    <select 
                      value={selectedOrder.status}
                      onChange={(e) => updateStatus(selectedOrder.id!, e.target.value as Order['status'])}
                      className={cn(
                        "w-full appearance-none bg-zinc-900 border border-white/5 rounded-2xl py-3 px-4 text-sm font-bold focus:outline-none",
                        statusColors[selectedOrder.status]
                      )}
                    >
                      <option value="pending">Pending</option>
                      <option value="processing">Processing</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Order Items</h4>
                <div className="space-y-2">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center">
                          <Package className="w-5 h-5 text-zinc-500" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white">{item.name}</p>
                          <p className="text-xs text-zinc-500">${item.price.toFixed(2)} x {item.quantity}</p>
                        </div>
                      </div>
                      <p className="text-sm font-bold text-white">${(item.price * item.quantity).toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <span className="text-emerald-500 font-bold">Total Amount</span>
                <span className="text-2xl font-black text-emerald-500">${selectedOrder.total.toFixed(2)}</span>
              </div>
            </div>
            
            <div className="p-6 border-t border-white/10 bg-white/5">
              <button 
                onClick={() => setSelectedOrder(null)}
                className="w-full py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
