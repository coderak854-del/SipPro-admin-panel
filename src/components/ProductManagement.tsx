import React, { useState, useEffect } from 'react';
import { Plus, Search, Filter, Edit2, Trash2, MoreVertical, Package, Image as ImageIcon, X, Loader2, MessageSquare, Star } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, onSnapshot, addDoc, deleteDoc, doc, updateDoc, query, orderBy, getDocs, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, auth } from '../firebase';
import type { Product, Category, Review } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function ProductManagement() {
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewingProduct, setReviewingProduct] = useState<Product | null>(null);
  const [productReviews, setProductReviews] = useState<Review[]>([]);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('All');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  
  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsubscribeProducts = onSnapshot(q, (snapshot) => {
      const productsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Product[];
      setProducts(productsData);
      setLoading(false);
    }, (error) => {
      console.error("Product listener error:", error);
    });

    // Use onSnapshot for categories too so the dropdown stays updated
    const qCat = query(collection(db, 'categories'), orderBy('name', 'asc'));
    const unsubscribeCategories = onSnapshot(qCat, (snapshot) => {
      const catData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Category[];
      setCategories(catData);
    }, (error) => {
      console.error("Category listener error in Products:", error);
    });

    return () => {
      unsubscribeProducts();
      unsubscribeCategories();
    };
  }, []);

  const [newReview, setNewReview] = useState({
    userName: auth.currentUser?.displayName || 'Admin',
    rating: 5,
    comment: '',
  });

  useEffect(() => {
    if (isReviewing && reviewingProduct?.id) {
      const q = query(
        collection(db, 'reviews'),
        where('productId', '==', reviewingProduct.id),
        orderBy('createdAt', 'desc')
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const reviews = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Review[];
        console.log("⭐ Product Reviews:", reviews);
        setProductReviews(reviews);
      }, (error) => handleFirestoreError(error, OperationType.GET, 'reviews'));
      return () => unsubscribe();
    }
  }, [isReviewing, reviewingProduct]);

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingProduct?.id) return;
    try {
      const reviewData = {
        productId: reviewingProduct.id,
        productName: reviewingProduct.name,
        productImage: reviewingProduct.images[0] || '',
        userId: auth.currentUser?.uid || 'admin',
        userName: newReview.userName,
        rating: newReview.rating,
        comment: newReview.comment,
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, 'reviews'), reviewData);
      setIsReviewing(false);
      setReviewingProduct(null);
      setNewReview({ userName: auth.currentUser?.displayName || 'Admin', rating: 5, comment: '' });
      alert("Review added successfully! ✅");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    }
  };

  const [newProduct, setNewProduct] = useState<Partial<Product>>({
    name: '',
    price: 0,
    discount: 0,
    category: '',
    images: [],
    description: '',
    stock: 10,
    isTrending: false,
    isBestSeller: false,
  });

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const sanitizedProduct = {
        ...newProduct,
        price: isNaN(newProduct.price as number) ? 0 : newProduct.price,
        discount: isNaN(newProduct.discount as number) ? 0 : newProduct.discount,
        stock: isNaN(newProduct.stock as number) ? 0 : newProduct.stock,
        isTrending: !!newProduct.isTrending,
        isBestSeller: !!newProduct.isBestSeller,
      };

      if (isEditing && editingProduct?.id) {
        const productData = {
          ...sanitizedProduct,
          updatedAt: new Date().toISOString()
        };
        await updateDoc(doc(db, 'products', editingProduct.id), productData);
        setIsEditing(false);
        setEditingProduct(null);
      } else {
        const productData = {
          ...sanitizedProduct,
          createdAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'products'), productData);
        setIsAdding(false);
      }
      setNewProduct({
        name: '',
        price: 0,
        discount: 0,
        category: '',
        images: [],
        description: '',
        stock: 10,
        isTrending: false,
        isBestSeller: false,
      });
    } catch (error) {
      handleFirestoreError(error, isEditing ? OperationType.UPDATE : OperationType.CREATE, 'products');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "sippro";
      const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "SipPro";
      
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", uploadPreset);
      
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error("Cloudinary Error Details:", errorData);
        throw new Error(errorData.error?.message || "Upload failed");
      }
      
      const data = await response.json();
      setNewProduct({ ...newProduct, images: [data.secure_url] });
    } catch (error) {
      console.error("Upload Error:", error);
      alert("Failed to upload image");
    } finally {
      setUploading(false);
    }
  };

  const handleEditClick = (product: Product) => {
    setEditingProduct(product);
    setNewProduct({
      name: product.name,
      price: product.price,
      discount: product.discount,
      category: product.category,
      images: product.images,
      description: product.description,
      stock: product.stock,
      isTrending: product.isTrending || false,
      isBestSeller: product.isBestSeller || false,
    });
    setIsEditing(true);
  };

  const handleDelete = async (id: string, collectionName: string) => {
    console.log("Deleting ID:", id);
    try {
      await deleteDoc(doc(db, collectionName, id));
      alert("Deleted ✅");
    } catch (error) {
      console.error("Delete Error:", error);
    }
  };

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1 md:gap-2">
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Product Management</h2>
          <p className="text-zinc-500 text-sm md:text-base">Add, edit, and manage your inventory here.</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-xl transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          Add Product
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
          <input 
            type="text" 
            placeholder="Search products..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-emerald-500/50 transition-all"
          />
        </div>
        <div className="relative min-w-[160px]">
          <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
          <select 
            value={selectedCategoryFilter}
            onChange={(e) => setSelectedCategoryFilter(e.target.value)}
            className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-emerald-500/50 transition-all appearance-none cursor-pointer"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        </div>
      ) : (
        <div className="bg-zinc-900 border border-white/5 rounded-2xl overflow-hidden" style={{ pointerEvents: "auto", zIndex: 1 }}>
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/5 border-b border-white/5">
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Product</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Price</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Stock</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {products
                .filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
                .filter(p => selectedCategoryFilter === 'All' || p.category === selectedCategoryFilter)
                .map((product) => (
                <tr key={product.id} className="hover:bg-white/5 transition-all group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-zinc-800 overflow-hidden border border-white/5 flex-shrink-0">
                        <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{product.name}</p>
                        <p className="text-xs text-zinc-500 truncate max-w-[200px]">{product.description}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-500 text-xs font-medium">
                      {product.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-white">${product.price.toFixed(2)}</span>
                      {product.discount && (
                        <span className="text-xs text-emerald-500 font-medium">-{product.discount}% OFF</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={cn(
                      "text-sm font-medium",
                      product.stock < 10 ? "text-rose-500" : "text-zinc-400"
                    )}>
                      {product.stock} units
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => {
                          setReviewingProduct(product);
                          setIsReviewing(true);
                        }}
                        className="p-2 text-zinc-500 hover:text-emerald-500 transition-all"
                        title="Write Review"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleEditClick(product)}
                        className="p-2 text-zinc-500 hover:text-white transition-all"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          console.log("DELETE CLICKED:", product.id);
                          handleDelete(product.id!, "products");
                        }}
                        className="px-3 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-lg transition-all text-xs font-bold"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-white/5">
          {products
            .filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
            .filter(p => selectedCategoryFilter === 'All' || p.category === selectedCategoryFilter)
            .map((product) => (
            <div key={product.id} className="p-4 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-zinc-800 overflow-hidden border border-white/5 flex-shrink-0">
                  <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-col gap-1">
                          <h4 className="text-sm font-bold text-white truncate">{product.name}</h4>
                          <div className="flex flex-wrap gap-1">
                            {product.isTrending && (
                              <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 text-[8px] font-bold uppercase tracking-tighter">Trending</span>
                            )}
                            {product.isBestSeller && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-500 text-[8px] font-bold uppercase tracking-tighter">Best Seller</span>
                            )}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 text-[10px] font-bold uppercase whitespace-nowrap">
                          {product.category}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 truncate mt-1">{product.description}</p>
                    </div>
              </div>
              
              <div className="flex items-center justify-between pt-2">
                <div className="flex flex-col">
                  <span className="text-lg font-bold text-white">${product.price.toFixed(2)}</span>
                  {product.discount && (
                    <span className="text-[10px] text-emerald-500 font-bold">-{product.discount}% OFF</span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Stock</p>
                    <p className={cn(
                      "text-sm font-bold",
                      product.stock < 10 ? "text-rose-500" : "text-white"
                    )}>{product.stock} units</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => {
                        setReviewingProduct(product);
                        setIsReviewing(true);
                      }}
                      className="p-2 text-zinc-400 hover:text-emerald-500"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => handleEditClick(product)}
                      className="p-2 text-zinc-400 hover:text-white"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      style={{ position: "relative", zIndex: 9999 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        console.log("DELETE CLICKED:", product.id);
                        handleDelete(product.id!, "products");
                      }}
                      className="px-3 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-lg transition-all text-xs font-bold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      )}

      {isReviewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full h-full sm:h-auto sm:max-w-md bg-zinc-950 border-0 sm:border border-white/10 rounded-none sm:rounded-3xl overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-white/10 flex items-center justify-between sticky top-0 bg-zinc-950 z-10">
              <h3 className="text-xl font-bold text-white">Write a Review</h3>
              <button 
                onClick={() => {
                  setIsReviewing(false);
                  setReviewingProduct(null);
                }} 
                className="p-2 text-zinc-500 hover:text-white transition-all"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAddReview} className="p-6 space-y-6">
              <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/5">
                <div className="w-12 h-12 rounded-lg bg-zinc-800 overflow-hidden">
                  <img src={reviewingProduct?.images[0]} alt="" className="w-full h-full object-cover" />
                </div>
                <div>
                  <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Reviewing</p>
                  <p className="text-sm text-white font-bold">{reviewingProduct?.name}</p>
                </div>
              </div>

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
                    setIsReviewing(false);
                    setReviewingProduct(null);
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

            {productReviews.length > 0 && (
              <div className="p-6 border-t border-white/10 space-y-4">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider">Existing Reviews</h4>
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                  {productReviews.map((review) => (
                    <div key={review.id} className="p-4 rounded-xl bg-white/5 border border-white/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <h5 className="text-sm font-bold text-white">{review.userName}</h5>
                        <div className="flex items-center gap-0.5">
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
                      <p className="text-xs text-zinc-400 italic">"{review.comment}"</p>
                      <p className="text-[10px] text-zinc-600">{new Date(review.createdAt).toLocaleDateString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {(isAdding || isEditing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full h-full sm:h-auto sm:max-w-2xl bg-zinc-950 border-0 sm:border border-white/10 rounded-none sm:rounded-3xl overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-white/10 flex items-center justify-between sticky top-0 bg-zinc-950 z-10">
              <h3 className="text-xl font-bold text-white">{isEditing ? 'Edit Product' : 'Add New Product'}</h3>
              <button 
                onClick={() => {
                  setIsAdding(false);
                  setIsEditing(false);
                  setEditingProduct(null);
                  setNewProduct({
                    name: '',
                    price: 0,
                    discount: 0,
                    category: '',
                    images: [],
                    description: '',
                    stock: 10,
                    isTrending: false,
                    isBestSeller: false,
                  });
                }} 
                className="p-2 text-zinc-500 hover:text-white transition-all"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAddProduct} className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-400">Product Name</label>
                  <input 
                    required
                    type="text" 
                    value={newProduct.name}
                    onChange={(e) => setNewProduct({...newProduct, name: e.target.value})}
                    className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-400">Category</label>
                  <select 
                    required
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({...newProduct, category: e.target.value})}
                    className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  >
                    <option value="">Select Category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-400">Price ($)</label>
                  <input 
                    required
                    type="number" 
                    step="0.01"
                    value={isNaN(newProduct.price as number) ? '' : newProduct.price}
                    onChange={(e) => setNewProduct({...newProduct, price: parseFloat(e.target.value)})}
                    className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-400">Discount (%)</label>
                  <input 
                    type="number" 
                    value={isNaN(newProduct.discount as number) ? '' : newProduct.discount}
                    onChange={(e) => setNewProduct({...newProduct, discount: parseFloat(e.target.value)})}
                    className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-400">Stock Quantity</label>
                  <input 
                    required
                    type="number" 
                    value={isNaN(newProduct.stock as number) ? '' : newProduct.stock}
                    onChange={(e) => setNewProduct({...newProduct, stock: parseInt(e.target.value)})}
                    className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  />
                </div>
                <div className="space-y-4">
                  <label className="text-sm font-medium text-zinc-400">Product Image</label>
                  
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-6 p-4 rounded-2xl bg-white/5 border border-white/5">
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <div className="relative">
                          <input 
                            type="checkbox" 
                            checked={newProduct.isTrending}
                            onChange={(e) => setNewProduct({...newProduct, isTrending: e.target.checked})}
                            className="sr-only"
                          />
                          <div className={cn(
                            "w-10 h-5 rounded-full transition-all duration-300",
                            newProduct.isTrending ? "bg-emerald-500" : "bg-zinc-700"
                          )} />
                          <div className={cn(
                            "absolute top-1 w-3 h-3 rounded-full bg-white transition-all duration-300",
                            newProduct.isTrending ? "right-1" : "left-1"
                          )} />
                        </div>
                        <span className="text-xs font-bold text-white uppercase tracking-wider">Trending Now</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer group">
                        <div className="relative">
                          <input 
                            type="checkbox" 
                            checked={newProduct.isBestSeller}
                            onChange={(e) => setNewProduct({...newProduct, isBestSeller: e.target.checked})}
                            className="sr-only"
                          />
                          <div className={cn(
                            "w-10 h-5 rounded-full transition-all duration-300",
                            newProduct.isBestSeller ? "bg-amber-500" : "bg-zinc-700"
                          )} />
                          <div className={cn(
                            "absolute top-1 w-3 h-3 rounded-full bg-white transition-all duration-300",
                            newProduct.isBestSeller ? "right-1" : "left-1"
                          )} />
                        </div>
                        <span className="text-xs font-bold text-white uppercase tracking-wider">Best Seller</span>
                      </label>
                    </div>

                    <div className="relative">
                      <ImageIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                      <input 
                        required
                        type="url" 
                        placeholder="Paste Image URL..."
                        value={newProduct.images?.[0] || ''}
                        onChange={(e) => setNewProduct({...newProduct, images: [e.target.value]})}
                        className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="h-px flex-1 bg-white/5"></div>
                      <span className="text-xs font-bold text-zinc-600 uppercase tracking-widest">OR</span>
                      <div className="h-px flex-1 bg-white/5"></div>
                    </div>

                    <div className="relative">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                        id="product-image-upload"
                      />
                      <label
                        htmlFor="product-image-upload"
                        className={cn(
                          "flex items-center justify-center gap-2 w-full py-3 px-4 bg-white/5 hover:bg-white/10 text-white rounded-xl border border-white/5 border-dashed cursor-pointer transition-all",
                          uploading && "opacity-50 cursor-wait"
                        )}
                      >
                        {uploading ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Plus className="w-5 h-5" />
                        )}
                        {uploading ? "Uploading..." : "Upload from Gallery"}
                      </label>
                    </div>

                    {newProduct.images?.[0] && (
                      <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-white/10">
                        <img 
                          src={newProduct.images[0]} 
                          alt="Preview" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <button
                          type="button"
                          onClick={() => setNewProduct({...newProduct, images: []})}
                          className="absolute top-2 right-2 p-1 bg-black/50 text-white rounded-full hover:bg-black/70 transition-all"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Description</label>
                <textarea 
                  required
                  rows={4}
                  value={newProduct.description}
                  onChange={(e) => setNewProduct({...newProduct, description: e.target.value})}
                  className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50 resize-none"
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setIsEditing(false);
                    setEditingProduct(null);
                    setNewProduct({
                      name: '',
                      price: 0,
                      discount: 0,
                      category: '',
                      images: [],
                      description: '',
                      stock: 10,
                    });
                  }}
                  className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-xl transition-all"
                >
                  {isEditing ? 'Update Product' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
