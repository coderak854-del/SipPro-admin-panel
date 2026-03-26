import React from 'react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth } from '../firebase';
import { Package, LogIn } from 'lucide-react';

export function Auth() {
  const [error, setError] = React.useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error('Login error:', error);
      if (error.code === 'auth/unauthorized-domain') {
        setError('This domain is not authorized in Firebase. Please add this URL to "Authorized domains" in your Firebase Console.');
      } else {
        setError(error.message || 'An error occurred during login.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6">
      <div className="max-w-md w-full p-12 rounded-[40px] bg-zinc-900 border border-white/10 text-center space-y-10 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-indigo-500" />
        
        <div className="space-y-6">
          <div className="w-20 h-20 bg-emerald-500 rounded-3xl flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20 rotate-3">
            <Package className="w-10 h-10 text-black -rotate-3" />
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black text-white tracking-tight">Admin Access</h2>
            <p className="text-zinc-500 font-medium">Please sign in to manage your store.</p>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm font-medium">
            {error}
          </div>
        )}

        <button
          onClick={handleLogin}
          className="w-full flex items-center justify-center gap-4 py-5 bg-white hover:bg-zinc-200 text-black font-black rounded-2xl transition-all duration-300 group"
        >
          <LogIn className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
          Sign in with Google
        </button>

        <p className="text-xs text-zinc-600 font-medium">
          Only authorized administrators can access this panel.
        </p>
      </div>
    </div>
  );
}
