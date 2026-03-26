import React, { useState, useEffect } from 'react';
import { Plus, Search, Trash2, Layers, X, Image as ImageIcon, Loader2, Edit2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, onSnapshot, addDoc, deleteDoc, doc, query, orderBy, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Category } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function CategoryManagement() {
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'categories'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const categoriesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Category[];
      setCategories(categoriesData);
      setLoading(false);
    }, (error) => {
      console.error("Category listener error:", error);
    });

    return () => unsubscribe();
  }, []);

  const [newCategory, setNewCategory] = useState<Partial<Category>>({
    name: '',
    icon: '',
  });

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (isEditing && editingCategory?.id) {
        const categoryData = {
          ...newCategory,
          updatedAt: new Date().toISOString()
        };
        await updateDoc(doc(db, 'categories', editingCategory.id), categoryData);
        setIsEditing(false);
        setEditingCategory(null);
      } else {
        const categoryData = {
          ...newCategory,
          createdAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'categories'), categoryData);
        setIsAdding(false);
      }
      setNewCategory({ name: '', icon: '' });
    } catch (error) {
      handleFirestoreError(error, isEditing ? OperationType.UPDATE : OperationType.CREATE, 'categories');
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
      setNewCategory({ ...newCategory, icon: data.secure_url });
    } catch (error) {
      console.error("Upload Error:", error);
      alert("Failed to upload image");
    } finally {
      setUploading(false);
    }
  };

  const handleEditClick = (category: Category) => {
    setEditingCategory(category);
    setNewCategory({
      name: category.name,
      icon: category.icon,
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
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Category Management</h2>
          <p className="text-zinc-500 text-sm md:text-base">Organize your products into logical groups.</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-xl transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          Add Category
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6" style={{ pointerEvents: "auto", zIndex: 1 }}>
          {categories.map((category) => (
            <div key={category.id} className="group relative p-6 rounded-2xl bg-zinc-900 border border-white/5 hover:border-white/10 transition-all duration-300">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 md:w-16 md:h-16 rounded-xl bg-zinc-800 overflow-hidden border border-white/5 flex items-center justify-center flex-shrink-0">
                  {category.icon ? (
                    <img src={category.icon} alt={category.name} className="w-full h-full object-cover" />
                  ) : (
                    <Layers className="w-6 h-6 md:w-8 md:h-8 text-zinc-600" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base md:text-lg font-bold text-white truncate">{category.name}</h3>
                  <p className="text-[10px] md:text-xs text-zinc-500">Created {new Date(category.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button 
                    onClick={() => handleEditClick(category)}
                    className="p-2 text-zinc-500 hover:text-white transition-all"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      console.log("DELETE CLICKED:", category.id);
                      handleDelete(category.id!, "categories");
                    }}
                    className="px-3 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-lg transition-all text-[10px] font-bold uppercase tracking-wider"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {(isAdding || isEditing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full h-full sm:h-auto sm:max-w-md bg-zinc-950 border-0 sm:border border-white/10 rounded-none sm:rounded-3xl overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-white/10 flex items-center justify-between sticky top-0 bg-zinc-950 z-10">
              <h3 className="text-xl font-bold text-white">{isEditing ? 'Edit Category' : 'Add New Category'}</h3>
              <button 
                onClick={() => {
                  setIsAdding(false);
                  setIsEditing(false);
                  setEditingCategory(null);
                  setNewCategory({ name: '', icon: '' });
                }} 
                className="p-2 text-zinc-500 hover:text-white transition-all"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAddCategory} className="p-6 space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Category Name</label>
                <input 
                  required
                  type="text" 
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({...newCategory, name: e.target.value})}
                  className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  placeholder="e.g. Spices"
                />
              </div>
              <div className="space-y-4">
                <label className="text-sm font-medium text-zinc-400">Category Icon</label>
                
                <div className="flex flex-col gap-4">
                  <div className="relative">
                    <ImageIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input 
                      required
                      type="url" 
                      placeholder="Paste Icon URL..."
                      value={newCategory.icon || ''}
                      onChange={(e) => setNewCategory({...newCategory, icon: e.target.value})}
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
                      id="category-icon-upload"
                    />
                    <label
                      htmlFor="category-icon-upload"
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

                  {newCategory.icon && (
                    <div className="relative w-24 h-24 mx-auto rounded-xl overflow-hidden border border-white/10">
                      <img 
                        src={newCategory.icon} 
                        alt="Preview" 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => setNewCategory({...newCategory, icon: ''})}
                        className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full hover:bg-black/70 transition-all"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setIsEditing(false);
                    setEditingCategory(null);
                    setNewCategory({ name: '', icon: '' });
                  }}
                  className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-xl transition-all"
                >
                  {isEditing ? 'Update Category' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
