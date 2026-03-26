import React, { useState, useEffect } from 'react';
import { Star, Trash2, Search, Loader2, MessageSquare, User, Package, Plus, X } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, onSnapshot, deleteDoc, doc, query, orderBy, addDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, auth } from '../firebase';
import type { Review, Product } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function ReviewManagement() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [products, setProducts] = useState<Record<string, Product>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newReview, setNewReview] = useState({
    productId: '',
    userName: auth.currentUser?.displayName || 'Admin',
    rating: 5,
    comment: '',
  });

  useEffect(() => {
    // Fetch products to map names
    const productsUnsubscribe = onSnapshot(collection(db, 'products'), (snapshot) => {
      const productsMap: Record<string, Product> = {};
      snapshot.docs.forEach(doc => {
        productsMap[doc.id] = { id: doc.id, ...doc.data() } as Product;
      });
      setProducts(productsMap);
    });

    const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const reviewsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Review[];
      console.log("⭐ Reviews:", reviewsData);
      setReviews(reviewsData);
      setLoading(false);
    }, (error) => {
      console.error("Review listener error:", error);
    });

    return () => {
      productsUnsubscribe();
      unsubscribe();
    };
  }, []);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this review?")) return;
    try {
      await deleteDoc(doc(db, 'reviews', id));
    } catch (error) {
      console.error("Delete Error:", error);
    }
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReview.productId) {
      alert("Please select a product");
      return;
    }
    try {
      const selectedProduct = products[newReview.productId];
      const reviewData = {
        productId: newReview.productId,
        productName: selectedProduct?.name || 'Unknown Product',
        productImage: selectedProduct?.images[0] || '',
        userId: auth.currentUser?.uid || 'admin',
        userName: newReview.userName,
        rating: newReview.rating,
        comment: newReview.comment,
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, 'reviews'), reviewData);
      setIsAdding(false);
      setNewReview({ productId: '', userName: auth.currentUser?.displayName || 'Admin', rating: 5, comment: '' });
      alert("Review added successfully! ✅");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    }
  };

  const filteredReviews = reviews.filter(review => 
    review.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    review.comment.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (review.productName || products[review.productId]?.name || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1 md:gap-2">
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Review Management</h2>
          <p className="text-zinc-500 text-sm md:text-base">Monitor and manage customer feedback.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input 
              type="text" 
              placeholder="Search reviews..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900 border border-white/5 rounded-xl py-2.5 pl-11 pr-4 text-sm text-white focus:outline-none focus:border-emerald-500/50 transition-all"
            />
          </div>
          <button 
            onClick={() => setIsAdding(true)}
            className="flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-xl transition-all duration-200 text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Write Review
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredReviews.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/50 rounded-3xl border border-white/5 border-dashed">
              <MessageSquare className="w-12 h-12 text-zinc-700 mb-4" />
              <p className="text-zinc-500 font-medium">No reviews found.</p>
            </div>
          ) : (
            filteredReviews.map((review) => (
              <div key={review.id} className="p-6 rounded-2xl bg-zinc-900 border border-white/5 hover:border-white/10 transition-all duration-300">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                  <div className="flex gap-4">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500 flex-shrink-0">
                      <User className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-white font-bold">{review.userName}</h4>
                        <span className="text-[10px] text-zinc-600 uppercase font-bold tracking-widest">•</span>
                        <span className="text-xs text-zinc-500">{new Date(review.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star 
                            key={i} 
                            className={cn(
                              "w-3 h-3",
                              i < review.rating ? "text-amber-500 fill-amber-500" : "text-zinc-700"
                            )} 
                          />
                        ))}
                      </div>
                      <p className="text-sm text-zinc-300 leading-relaxed mt-2">{review.comment}</p>
                    </div>
                  </div>

                    <div className="flex flex-col sm:flex-row md:flex-col items-end gap-4 min-w-[200px]">
                      <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 w-full">
                        <div className="w-10 h-10 rounded-lg bg-zinc-800 overflow-hidden flex-shrink-0">
                          {(review.productImage || products[review.productId]?.images[0]) && (
                            <img src={review.productImage || products[review.productId]?.images[0]} alt="" className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Product</p>
                          <p className="text-xs text-white font-bold truncate">{review.productName || products[review.productId]?.name || "Unknown Product"}</p>
                        </div>
                      </div>
                    <button 
                      onClick={() => handleDelete(review.id!)}
                      className="flex items-center gap-2 px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-lg transition-all text-xs font-bold uppercase tracking-wider"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete Review
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full h-full sm:h-auto sm:max-w-md bg-zinc-950 border-0 sm:border border-white/10 rounded-none sm:rounded-3xl overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-white/10 flex items-center justify-between sticky top-0 bg-zinc-950 z-10">
              <h3 className="text-xl font-bold text-white">Write a Review</h3>
              <button 
                onClick={() => {
                  setIsAdding(false);
                  setNewReview({ productId: '', userName: auth.currentUser?.displayName || 'Admin', rating: 5, comment: '' });
                }} 
                className="p-2 text-zinc-500 hover:text-white transition-all"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAddReview} className="p-6 space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">User Name</label>
                <input 
                  type="text"
                  required
                  value={newReview.userName}
                  onChange={(e) => setNewReview({...newReview, userName: e.target.value})}
                  className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  placeholder="Enter customer name..."
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Select Product</label>
                <select 
                  required
                  value={newReview.productId}
                  onChange={(e) => setNewReview({...newReview, productId: e.target.value})}
                  className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                >
                  <option value="">Choose a product...</option>
                  {Object.values(products).map((product) => (
                    <option key={product.id} value={product.id}>{product.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Rating</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setNewReview({ ...newReview, rating: star })}
                      className={cn(
                        "p-2 rounded-lg transition-all",
                        newReview.rating >= star ? "text-amber-500" : "text-zinc-700"
                      )}
                    >
                      <Star className={cn("w-6 h-6", newReview.rating >= star && "fill-amber-500")} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Comment</label>
                <textarea 
                  required
                  rows={4}
                  value={newReview.comment}
                  onChange={(e) => setNewReview({...newReview, comment: e.target.value})}
                  className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50 resize-none"
                  placeholder="Share your thoughts about this product..."
                />
              </div>

              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setNewReview({ productId: '', userName: auth.currentUser?.displayName || 'Admin', rating: 5, comment: '' });
                  }}
                  className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-xl transition-all"
                >
                  Submit Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
