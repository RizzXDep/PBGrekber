import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShoppingCart, User, ShieldCheck, LogOut, LayoutDashboard, Search, Bell, Menu, X, Tag } from 'lucide-react';
import { auth } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { UserProfile } from '../types';
import { useNotifications } from '../hooks/useNotifications';

interface NavbarProps {
  user: any;
  profile: UserProfile | null;
  onNavigate: (page: string) => void;
}

export default function Navbar({ user, profile, onNavigate }: NavbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { requestPermission } = useNotifications();

  return (
    <>
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100 px-4 md:px-6 py-4 flex items-center justify-between shadow-sm">
        <div 
          className="flex items-center gap-2 cursor-pointer" 
          onClick={() => onNavigate('home')}
        >
          <div className="bg-orange-500 p-2 rounded-xl">
            <ShieldCheck className="text-white w-5 h-5 md:w-6 md:h-6" />
          </div>
          <span className="text-lg md:text-xl font-bold tracking-tight text-gray-900">
            PBG <span className="text-orange-500">Rekber</span>
          </span>
        </div>

        <div className="hidden lg:flex items-center bg-gray-100 rounded-full px-4 py-2 w-1/3 mx-4">
          <Search className="text-gray-400 w-4 h-4 mr-2" />
          <input 
            type="text" 
            placeholder="Cari akun gaming, premium..." 
            className="bg-transparent border-none outline-none text-sm w-full"
          />
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          {user ? (
            <>
              {/* Desktop Only Labels */}
              <div className="hidden md:flex items-center gap-4">
                {profile?.isAdmin && (
                  <button 
                    onClick={() => onNavigate('admin')}
                    className="flex items-center gap-2 text-red-600 hover:text-red-700 transition-colors font-black text-[10px] uppercase tracking-widest bg-red-50 px-3 py-2 rounded-xl"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin Panel</span>
                  </button>
                )}
                <button 
                  onClick={() => onNavigate('dashboard')}
                  className="flex items-center gap-2 text-gray-600 hover:text-orange-500 transition-colors font-medium text-sm"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Dashboard</span>
                </button>
                <button 
                  onClick={() => onNavigate('negotiations')}
                  className="flex items-center gap-2 text-gray-600 hover:text-orange-500 transition-colors font-medium text-sm"
                >
                  <Tag className="w-4 h-4" />
                  <span>Nego Harga</span>
                </button>
                <button 
                  onClick={() => onNavigate('create-listing')}
                  className="flex items-center gap-2 text-gray-600 hover:text-orange-500 transition-colors font-medium text-sm"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Jual Akun</span>
                </button>
              </div>

              {/* Notification Button */}
              <button 
                onClick={requestPermission}
                className="p-2 text-gray-400 hover:text-orange-500 transition-colors"
                title="Aktifkan Notifikasi Browser"
              >
                <Bell className="w-5 h-5" />
              </button>

              {/* User Avatar */}
              <button 
                onClick={() => onNavigate('profile')}
                className="flex items-center gap-2 bg-gray-100 p-1.5 md:p-2 rounded-full hover:bg-gray-200 transition-colors"
              >
                {profile?.profilePic ? (
                  <img src={profile.profilePic} alt="Profile" className="w-5 h-5 md:w-6 md:h-6 rounded-full object-cover" />
                ) : (
                  <User className="w-5 h-5 text-gray-600" />
                )}
              </button>

              {/* Mobile Menu Toggle */}
              <button 
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="md:hidden p-2 text-gray-600"
              >
                {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>

              <button 
                onClick={() => signOut(auth)}
                className="hidden md:block text-gray-400 hover:text-red-500 transition-colors"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 md:gap-3">
              <button 
                onClick={() => onNavigate('login')}
                className="text-gray-600 font-medium hover:text-orange-500 transition-colors px-2 md:px-4 py-2 text-sm md:text-base"
              >
                Masuk
              </button>
              <button 
                onClick={() => onNavigate('register')}
                className="bg-orange-500 text-white font-semibold px-4 md:px-6 py-2 rounded-full hover:bg-orange-600 transition-all shadow-lg hover:shadow-orange-200 text-sm md:text-base"
              >
                Daftar
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Mobile Slide-over Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setIsMenuOpen(false)}
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="absolute right-0 top-0 bottom-0 w-3/4 bg-white shadow-2xl flex flex-col p-8"
            >
              <div className="flex items-center justify-between mb-10">
                <span className="font-black text-xl text-gray-900 tracking-tighter">NAVIGASI</span>
                <X className="w-6 h-6 text-gray-400" onClick={() => setIsMenuOpen(false)} />
              </div>

              <div className="space-y-6">
                {profile?.isAdmin && (
                  <button 
                    onClick={() => { onNavigate('admin'); setIsMenuOpen(false); }}
                    className="w-full flex items-center gap-4 text-red-600 font-black text-xs uppercase tracking-widest bg-red-50 p-4 rounded-2xl"
                  >
                    <ShieldCheck className="w-5 h-5" />
                    <span>Admin Panel</span>
                  </button>
                )}
                <button 
                  onClick={() => { onNavigate('dashboard'); setIsMenuOpen(false); }}
                  className="w-full flex items-center gap-4 text-gray-900 font-bold p-4 hover:bg-gray-50 rounded-2xl transition-colors"
                >
                  <LayoutDashboard className="w-5 h-5 text-orange-500" />
                  <span>Dashboard</span>
                </button>
                <button 
                  onClick={() => { onNavigate('negotiations'); setIsMenuOpen(false); }}
                  className="w-full flex items-center gap-4 text-gray-900 font-bold p-4 hover:bg-gray-50 rounded-2xl transition-colors"
                >
                  <Tag className="w-5 h-5 text-orange-500" />
                  <span>Nego Harga</span>
                </button>
                <button 
                  onClick={() => { onNavigate('create-listing'); setIsMenuOpen(false); }}
                  className="w-full flex items-center gap-4 text-gray-900 font-bold p-4 hover:bg-gray-50 rounded-2xl transition-colors"
                >
                  <ShoppingCart className="w-5 h-5 text-orange-500" />
                  <span>Jual Akun</span>
                </button>
                <button 
                  onClick={() => { onNavigate('profile'); setIsMenuOpen(false); }}
                  className="w-full flex items-center gap-4 text-gray-900 font-bold p-4 hover:bg-gray-50 rounded-2xl transition-colors"
                >
                  <User className="w-5 h-5 text-orange-500" />
                  <span>Profil Saya</span>
                </button>
                
                <div className="pt-10 border-t border-gray-100">
                  <button 
                    onClick={() => { signOut(auth); setIsMenuOpen(false); }}
                    className="w-full flex items-center gap-4 text-red-500 font-bold p-4 hover:bg-red-50 rounded-2xl transition-colors"
                  >
                    <LogOut className="w-5 h-5" />
                    <span>Keluar Akun</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
