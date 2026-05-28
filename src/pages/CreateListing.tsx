import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Plus, ImageIcon, Info, ChevronRight, 
  Trash2, Upload, DollarSign, FileText,
  ShieldCheck, ArrowLeft
} from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserProfile } from '../types';
import toast from 'react-hot-toast';

interface CreateListingProps {
  user: any;
  profile: UserProfile | null;
  onNavigate: (page: string) => void;
}

export default function CreateListing({ user, profile, onNavigate }: CreateListingProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    basePrice: 0,
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [specPhotos, setSpecPhotos] = useState<string[]>([]);

  const adminFee = formData.basePrice <= 59000 
    ? Math.max(2500, Math.floor(formData.basePrice * 0.1)) // Min fee 2500 for safety if 0
    : Math.floor(formData.basePrice * 0.06);

  const totalPrice = formData.basePrice + adminFee;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'main' | 'spec') => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        if (target === 'main') {
          setPhotos(prev => [...prev, base64].slice(0, 10));
        } else {
          setSpecPhotos(prev => [...prev, base64].slice(0, 10));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemovePhoto = (idx: number, target: 'main' | 'spec') => {
    if (target === 'main') {
      setPhotos(prev => prev.filter((_, i) => i !== idx));
    } else {
      setSpecPhotos(prev => prev.filter((_, i) => i !== idx));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (profile?.verificationStatus !== 'verified' || !profile?.isLocationVerified) {
      toast.error('Gagal! Anda wajib Verifikasi Identitas & Lokasi di profil terlebih dahulu.', {
        duration: 5000,
        icon: '🔒'
      });
      return;
    }

    if (photos.length === 0) {
      toast.error('Gunakan minimal 1 foto utama');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'listings'), {
        sellerId: user.uid,
        title: formData.title,
        description: formData.description,
        basePrice: formData.basePrice,
        adminFee,
        totalPrice,
        photos,
        fullSpecPhotos: specPhotos,
        status: 'available',
        createdAt: serverTimestamp(),
      });

      toast.success('Iklan berhasil ditayangkan!');
      onNavigate('marketplace');
    } catch (e) {
      toast.error('Gagal membuat iklan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      <button 
        onClick={() => onNavigate('marketplace')}
        className="mb-6 flex items-center gap-2 text-gray-400 hover:text-orange-500 transition-colors font-bold text-xs uppercase tracking-widest"
      >
        <ArrowLeft className="w-4 h-4" /> Batal & Kembali
      </button>
      <div className="bg-white rounded-[40px] shadow-soft border border-gray-100 overflow-hidden">
        <div className="p-10 border-b border-gray-50 flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-black text-gray-900 tracking-tight">Pasang Iklan Akun</h2>
            <p className="text-gray-400 text-sm font-bold uppercase tracking-widest mt-1">Jual Akun Cepat & Aman via Rekber</p>
          </div>
          <div className="bg-orange-50 text-orange-500 w-16 h-16 rounded-[24px] flex items-center justify-center">
            <Plus className="w-8 h-8" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-10 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {/* Left: Basic Info */}
            <div className="space-y-8">
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 px-1">Judul Iklan</label>
                <div className="relative">
                  <FileText className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 w-5 h-5" />
                  <input 
                    type="text" 
                    value={formData.title}
                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                    placeholder="Contoh: Akun ML Skin Epic, Akun Valo Full Skin..."
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-orange-500 transition-colors font-medium"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 px-1">Deskripsi & Spek</label>
                <textarea 
                  rows={6}
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  placeholder="Jelaskan detail akun Anda secara jujur..."
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:border-orange-500 transition-colors font-medium resize-none text-sm"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 px-1">Harga Bersih (Seller Terima)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-black">Rp</span>
                  <input 
                    type="number" 
                    value={formData.basePrice}
                    onChange={(e) => setFormData({...formData, basePrice: parseInt(e.target.value) || 0})}
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-orange-500 transition-colors font-black text-xl"
                    required
                  />
                </div>
                <div className="mt-4 bg-blue-50 p-6 rounded-3xl border border-blue-100 space-y-3">
                   <div className="flex justify-between items-center text-xs">
                     <span className="text-blue-500 font-bold uppercase">Biaya Jasa Rekber</span>
                     <span className="text-blue-700 font-black">+ Rp {adminFee.toLocaleString('id-ID')}</span>
                   </div>
                   <div className="pt-3 border-t border-blue-200 flex justify-between items-center">
                     <span className="text-blue-900 font-black text-sm uppercase">Total Harga Marketplace</span>
                     <span className="text-blue-900 font-black text-xl">Rp {totalPrice.toLocaleString('id-ID')}</span>
                   </div>
                   <p className="text-[10px] text-blue-500 italic mt-2 font-medium">
                     *Peringatan: Harga yang tampil di marketplace otomatis ditambah biaya admin sesuai aturan PBG Rekber.
                   </p>
                </div>
              </div>
            </div>

            {/* Right: Photos */}
            <div className="space-y-10">
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-4 px-1">Foto Utama Iklan (Max 10)</label>
                <div className="grid grid-cols-3 gap-3">
                  {photos.map((p, i) => (
                    <div key={i} className="aspect-square rounded-2xl overflow-hidden relative group">
                      <img src={p} className="w-full h-full object-cover" />
                      <button 
                        type="button" 
                        onClick={() => handleRemovePhoto(i, 'main')}
                        className="absolute inset-0 bg-red-500/80 items-center justify-center hidden group-hover:flex transition-all"
                      >
                        <Trash2 className="text-white w-6 h-6" />
                      </button>
                    </div>
                  ))}
                  {photos.length < 10 && (
                    <div className="aspect-square bg-gray-50 border-2 border-dashed border-gray-100 rounded-2xl flex items-center justify-center relative cursor-pointer hover:bg-gray-100 transition-all">
                      <Plus className="text-gray-300 w-8 h-8" />
                      <input 
                        type="file" 
                        multiple 
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'main')}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-4 px-1">Foto Full Spek / Sesuai (Optional)</label>
                <div className="grid grid-cols-3 gap-3">
                  {specPhotos.map((p, i) => (
                    <div key={i} className="aspect-square rounded-2xl overflow-hidden relative group">
                      <img src={p} className="w-full h-full object-cover" />
                      <button 
                         type="button" 
                         onClick={() => handleRemovePhoto(i, 'spec')}
                         className="absolute inset-0 bg-red-500/80 items-center justify-center hidden group-hover:flex transition-all"
                      >
                        <Trash2 className="text-white w-6 h-6" />
                      </button>
                    </div>
                  ))}
                  {specPhotos.length < 10 && (
                    <div className="aspect-square bg-gray-50 border-2 border-dashed border-gray-100 rounded-2xl flex items-center justify-center relative cursor-pointer hover:bg-gray-100 transition-all">
                      <ImageIcon className="text-gray-300 w-8 h-8" />
                      <input 
                        type="file" 
                        multiple 
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'spec')}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-10 border-t border-gray-100">
            <button 
              type="submit" 
              disabled={loading}
              className="w-full btn-primary !py-6 !rounded-3xl text-xl"
            >
              <ShieldCheck className="w-6 h-6" />
              {loading ? 'MENERBITKAN IKLAN...' : 'TERBITKAN IKLAN SEKARANG'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
