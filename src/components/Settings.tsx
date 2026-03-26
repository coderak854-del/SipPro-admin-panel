import React, { useState, useEffect } from 'react';
import { Save, RefreshCw, DollarSign, Percent, Globe, Bell, Shield, Smartphone, Loader2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Settings as SettingsType } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Settings() {
  const [settings, setSettings] = useState<SettingsType>({
    appName: 'Fresh Grocer Admin',
    bannerAutoRotation: true,
    deliveryCharges: 5.00,
    discountSettings: 'seasonal_sale_2026',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'settings', 'app_config'), (doc) => {
      if (doc.exists()) {
        setSettings(doc.data() as SettingsType);
      }
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/app_config');
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const sanitizedSettings = {
        ...settings,
        deliveryCharges: isNaN(settings.deliveryCharges) ? 0 : settings.deliveryCharges,
      };
      await setDoc(doc(db, 'settings', 'app_config'), sanitizedSettings);
      alert('Settings saved successfully!');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'settings/app_config');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1 md:gap-2">
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">App Settings</h2>
          <p className="text-zinc-500 text-sm md:text-base">Configure your application's global behavior and preferences.</p>
        </div>
        <button 
          onClick={handleSave}
          disabled={saving}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold rounded-xl transition-all duration-200"
        >
          {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-zinc-900 border border-white/5 space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <Globe className="w-5 h-5 text-indigo-500" />
              <h3 className="text-lg font-bold text-white">General Settings</h3>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-400">Application Name</label>
              <input 
                type="text" 
                value={settings.appName}
                onChange={(e) => setSettings({...settings, appName: e.target.value})}
                className="w-full bg-zinc-800 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
              <div className="flex items-center gap-3">
                <RefreshCw className="w-5 h-5 text-emerald-500" />
                <div>
                  <p className="text-sm font-bold text-white">Banner Auto-Rotation</p>
                  <p className="text-[10px] md:text-xs text-zinc-500">Automatically cycle through home banners</p>
                </div>
              </div>
              <button 
                onClick={() => setSettings({...settings, bannerAutoRotation: !settings.bannerAutoRotation})}
                className={cn(
                  "w-12 h-6 rounded-full transition-all duration-300 relative flex-shrink-0",
                  settings.bannerAutoRotation ? "bg-emerald-500" : "bg-zinc-700"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-300",
                  settings.bannerAutoRotation ? "right-1" : "left-1"
                )} />
              </button>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-zinc-900 border border-white/5 space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <DollarSign className="w-5 h-5 text-amber-500" />
              <h3 className="text-lg font-bold text-white">Financial Settings</h3>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-400">Base Delivery Charge ($)</label>
              <input 
                type="number" 
                step="0.01"
                value={isNaN(settings.deliveryCharges) ? '' : settings.deliveryCharges}
                onChange={(e) => setSettings({...settings, deliveryCharges: parseFloat(e.target.value)})}
                className="w-full bg-zinc-800 border border-white/5 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-400">Active Discount Code</label>
              <div className="relative">
                <Percent className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                <input 
                  type="text" 
                  value={settings.discountSettings}
                  onChange={(e) => setSettings({...settings, discountSettings: e.target.value})}
                  className="w-full bg-zinc-800 border border-white/5 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-zinc-900 border border-white/5 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <Bell className="w-5 h-5 text-rose-500" />
              <h3 className="text-lg font-bold text-white">Notification Preferences</h3>
            </div>
            {[
              { label: 'New Order Alerts', desc: 'Notify when a customer places an order' },
              { label: 'Low Stock Alerts', desc: 'Notify when products are running low' },
              { label: 'User Registration', desc: 'Notify when a new user signs up' },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                <div className="min-w-0 pr-4">
                  <p className="text-sm font-bold text-white truncate">{item.label}</p>
                  <p className="text-[10px] md:text-xs text-zinc-500 truncate">{item.desc}</p>
                </div>
                <button className="w-12 h-6 rounded-full bg-emerald-500 relative flex-shrink-0">
                  <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white" />
                </button>
              </div>
            ))}
          </div>

          <div className="p-6 rounded-3xl bg-zinc-900 border border-white/5 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <Shield className="w-5 h-5 text-blue-500" />
              <h3 className="text-lg font-bold text-white">Security & Access</h3>
            </div>
            <button className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all text-left">
              <div className="flex items-center gap-3 min-w-0">
                <Smartphone className="w-5 h-5 text-zinc-400 flex-shrink-0" />
                <span className="text-sm font-bold text-white truncate">Two-Factor Authentication</span>
              </div>
              <span className="text-xs text-emerald-500 font-bold flex-shrink-0 ml-2">Enabled</span>
            </button>
            <button className="w-full py-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-sm font-bold rounded-xl transition-all">
              Reset Admin Password
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
