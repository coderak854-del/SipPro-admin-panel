import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, ImageIcon, X, Layout, Loader2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, onSnapshot, addDoc, deleteDoc, doc, query, orderBy, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Banner } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function BannerManagement() {
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'banners'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const bannersData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Banner[];
      setBanners(bannersData);
      setLoading(false);
    }, (error) => {
      console.error("Banner listener error:", error);
    });

    return () => unsubscribe();
  }, []);

  const [newBanner, setNewBanner] = useState<Partial<Banner>>({
    title: '',
    subtitle: '',
    image: '',
  });

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (isEditing && editingBanner?.id) {
        const bannerData = {
          ...newBanner,
          updatedAt: new Date().toISOString()
        };
        await updateDoc(doc(db, 'banners', editingBanner.id), bannerData);
        setIsEditing(false);
        setEditingBanner(null);
      } else {
        const bannerData = {
          ...newBanner,
          createdAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'banners'), bannerData);
        setIsAdding(false);
      }
      setNewBanner({ title: '', subtitle: '', image: '' });
    } catch (error) {
      handleFirestoreError(error, isEditing ? OperationType.UPDATE : OperationType.CREATE, 'banners');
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
      setNewBanner({ ...newBanner, image: data.secure_url });
    } catch (error) {
      console.error("Upload Error:", error);
      alert("Failed to upload image");
    } finally {
      setUploading(false);
    }
  };

  const handleEditClick = (banner: Banner) => {
    setEditingBanner(banner);
    setNewBanner({
      title: banner.title,
      subtitle: banner.subtitle,
      image: banner.image,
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
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Banner Management</h2>
          <p className="text-zinc-500 text-sm md:text-base">Control the visual highlights of your home screen.</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-xl transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          Add Banner
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:gap-8" style={{ pointerEvents: "auto", zIndex: 1 }}>
          {banners.map((banner) => (
            <div key={banner.id} className="group relative rounded-2xl md:rounded-3xl overflow-hidden bg-zinc-900 border border-white/5 hover:border-white/10 transition-all duration-300">
              <div className="aspect-[2/1] md:aspect-[3/1] relative">
                <img src={banner.image} alt={banner.title} className="w-full h-full object-cover opacity-60" />
                <div className="absolute inset-0 flex flex-col justify-center p-6 md:p-12 bg-gradient-to-r from-black/80 to-transparent">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-2xl md:text-4xl font-bold text-white mb-1 md:mb-2">{banner.title}</h3>
                      <p className="text-sm md:text-xl text-zinc-300">{banner.subtitle}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleEditClick(banner)}
                        className="p-2 md:p-3 bg-white/10 backdrop-blur-md hover:bg-white/20 text-white rounded-xl transition-all"
                      >
                        <Edit2 className="w-4 h-4 md:w-5 md:h-5" />
                      </button>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          console.log("DELETE CLICKED:", banner.id);
                          handleDelete(banner.id!, "banners");
                        }}
                        className="px-4 py-2 bg-rose-500/20 backdrop-blur-md hover:bg-rose-500/30 text-rose-500 rounded-xl transition-all text-xs font-bold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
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
              <h3 className="text-xl font-bold text-white">{isEditing ? 'Edit Banner' : 'Add New Banner'}</h3>
              <button 
                onClick={() => {
                  setIsAdding(false);
                  setIsEditing(false);
                  setEditingBanner(null);
                  setNewBanner({ title: '', subtitle: '', image: '' });
                }} 
                className="p-2 text-zinc-500 hover:text-white transition-all"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAddBanner} className="p-6 space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Banner Title</label>
                <input 
                  required
                  type="text" 
                  value={newBanner.title}
                  onChange={(e) => setNewBanner({...newBanner, title: e.target.value})}
                  className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  placeholder="e.g. Fresh Offer"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Subtitle</label>
                <input 
                  type="text" 
                  value={newBanner.subtitle}
                  onChange={(e) => setNewBanner({...newBanner, subtitle: e.target.value})}
                  className="w-full bg-zinc-900 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
                  placeholder="e.g. 20% OFF"
                />
              </div>
              <div className="space-y-4">
                <label className="text-sm font-medium text-zinc-400">Banner Image</label>
                
                <div className="flex flex-col gap-4">
                  <div className="relative">
                    <ImageIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input 
                      required
                      type="url" 
                      placeholder="Paste Image URL..."
                      value={newBanner.image || ''}
                      onChange={(e) => setNewBanner({...newBanner, image: e.target.value})}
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
                      id="banner-image-upload"
                    />
                    <label
                      htmlFor="banner-image-upload"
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

                  {newBanner.image && (
                    <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-white/10">
                      <img 
                        src={newBanner.image} 
                        alt="Preview" 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => setNewBanner({...newBanner, image: ''})}
                        className="absolute top-2 right-2 p-1 bg-black/50 text-white rounded-full hover:bg-black/70 transition-all"
                      >
                        <X className="w-4 h-4" />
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
                    setEditingBanner(null);
                    setNewBanner({ title: '', subtitle: '', image: '' });
                  }}
                  className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-xl transition-all"
                >
                  {isEditing ? 'Update Banner' : 'Save Banner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
