import React, { useState, useEffect } from 'react';
import { Search, Filter, Mail, Phone, Calendar, User as UserIcon, ShieldCheck, ShieldAlert, Loader2, X, ShoppingBag } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, onSnapshot, updateDoc, doc, query, orderBy, where, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { User, Order } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function UserManagement() {
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUserOrders, setSelectedUserOrders] = useState<{user: User, orders: Order[]} | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const usersData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as User[];
      setUsers(usersData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });

    return () => unsubscribe();
  }, []);

  const toggleAdmin = async (userId: string, currentRole: User['role']) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    if (!window.confirm(`Are you sure you want to make this user a ${newRole}?`)) return;
    
    try {
      await updateDoc(doc(db, 'users', userId), { role: newRole });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const viewHistory = async (user: User) => {
    setLoadingOrders(true);
    try {
      // Remove orderBy from query to avoid index requirement, sort client-side instead
      const q = query(collection(db, 'all_orders'), where('userId', '==', user.id));
      const snapshot = await getDocs(q);
      const orders = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() })) as Order[];
      
      // Client-side sort by createdAt descending
      orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      setSelectedUserOrders({ user, orders });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'all_orders');
    } finally {
      setLoadingOrders(false);
    }
  };

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8">
      <div className="flex flex-col gap-1 md:gap-2">
        <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">User Management</h2>
        <p className="text-zinc-500 text-sm md:text-base">View and manage your registered customers and admins.</p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
          <input 
            type="text" 
            placeholder="Search users by name or email..." 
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {users.filter(u => u.name.toLowerCase().includes(searchQuery.toLowerCase()) || u.email.toLowerCase().includes(searchQuery.toLowerCase())).map((user) => (
            <div key={user.id} className="group p-6 rounded-3xl bg-zinc-900 border border-white/5 hover:border-white/10 transition-all duration-300">
              <div className="flex items-start justify-between mb-6">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                  <UserIcon className="w-6 h-6" />
                </div>
                <div className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border",
                  user.role === 'admin' ? "bg-amber-500/10 text-amber-500 border-amber-500/20" : "bg-zinc-500/10 text-zinc-500 border-zinc-500/20"
                )}>
                  {user.role}
                </div>
              </div>

              <div className="space-y-4">
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-white mb-1 truncate">{user.name}</h3>
                  <div className="flex items-center gap-2 text-zinc-500 text-sm">
                    <Mail className="w-3 h-3 flex-shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/5 space-y-2">
                  <div className="flex items-center gap-2 text-zinc-500 text-xs">
                    <Phone className="w-3 h-3 flex-shrink-0" />
                    <span className="truncate">{user.phone || 'No phone provided'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-zinc-500 text-xs">
                    <Calendar className="w-3 h-3 flex-shrink-0" />
                    <span>Joined {new Date(user.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="pt-4 flex items-center gap-2">
                  <button 
                    onClick={() => viewHistory(user)}
                    disabled={loadingOrders}
                    className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-white text-xs font-bold rounded-lg transition-all disabled:opacity-50"
                  >
                    {loadingOrders ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'View History'}
                  </button>
                  <button 
                    onClick={() => toggleAdmin(user.id!, user.role)}
                    className={cn(
                      "p-2 rounded-lg transition-all",
                      user.role === 'admin' 
                        ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-500" 
                        : "bg-amber-500/10 hover:bg-amber-500/20 text-amber-500"
                    )}
                  >
                    {user.role === 'admin' ? <ShieldAlert className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedUserOrders && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-zinc-950 border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Order History</h3>
                  <p className="text-xs text-zinc-500">{selectedUserOrders.user.name}</p>
                </div>
              </div>
              <button onClick={() => setSelectedUserOrders(null)} className="p-2 text-zinc-500 hover:text-white transition-all">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
              {selectedUserOrders.orders.length > 0 ? (
                selectedUserOrders.orders.map((order) => (
                  <div key={order.id} className="p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-white mb-1">Order #{order.id?.slice(-6)}</p>
                      <p className="text-xs text-zinc-500">{new Date(order.createdAt).toLocaleDateString()} • {order.items.length} items</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black text-white mb-1">${order.total.toFixed(2)}</p>
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border",
                        order.status === 'delivered' ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" :
                        order.status === 'pending' ? "bg-amber-500/10 text-amber-500 border-amber-500/20" :
                        "bg-zinc-500/10 text-zinc-500 border-zinc-500/20"
                      )}>
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12">
                  <ShoppingBag className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
                  <p className="text-zinc-500 text-sm">No orders found for this user.</p>
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-white/10 bg-white/5">
              <button 
                onClick={() => setSelectedUserOrders(null)}
                className="w-full py-3 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
              >
                Close History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
