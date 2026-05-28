import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, Phone, CreditCard, Shield, Camera, 
  Upload, CheckCircle, AlertCircle, RefreshCw,
  Clock, Check, ShieldCheck, ArrowLeft, MapPin
} from 'lucide-react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';
import { UserProfile } from '../types';
import toast from 'react-hot-toast';
import axios from 'axios';

interface ProfileProps {
  user: any;
  profile: UserProfile | null;
  setProfile: (p: UserProfile) => void;
  onBack?: () => void;
}

export default function Profile({ user, profile, setProfile, onBack }: ProfileProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: profile?.name || '',
    phone: profile?.phone || '',
    danaNumber: profile?.danaNumber || '',
  });
  const [otpCode, setOtpCode] = useState('');
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [verifyingStatus, setVerifyingStatus] = useState<'none' | 'phone' | 'dana'>('none');
  const [showChangeRequestModal, setShowChangeRequestModal] = useState(false);
  const [changeRequestData, setChangeRequestData] = useState({
    type: 'DANA' as 'DANA' | 'BANK',
    number: '',
    name: '',
    reason: ''
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name,
        phone: profile.phone || '',
        danaNumber: profile.danaNumber || '',
      });
    }
  }, [profile]);

  const handleUpdateProfile = async (updates: any) => {
    if (!user) return;
    setLoading(true);
    try {
      const docRef = doc(db, 'users', user.uid);
      await updateDoc(docRef, updates);
      setProfile({ ...profile!, ...updates });
      toast.success('Profil diperbarui');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}`);
      toast.error('Gagal memperbarui profil');
    } finally {
      setLoading(false);
    }
  };

  const requestLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Browser tidak mendukung akses lokasi');
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const locationData = {
            latitude,
            longitude,
            timestamp: serverTimestamp()
          };
          
          await handleUpdateProfile({
            location: locationData,
            isLocationVerified: true
          });
          toast.success('Lokasi berhasil disimpan!');
        } catch (e) {
          toast.error('Gagal menyimpan lokasi');
        } finally {
          setLoading(false);
        }
      },
      (error) => {
        toast.error('Gagal akses lokasi. Pastikan izin diaktifkan.');
        setLoading(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const sendOtp = async (type: 'phone' | 'dana') => {
    const target = type === 'phone' ? formData.phone : formData.danaNumber;
    if (!target || target.length < 10) {
      toast.error('Nomor tidak valid');
      return;
    }

    setLoading(true);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(code);
    setVerifyingStatus(type);

    try {
      await axios.post('/api/otp/send', { phone: target, code });
      setShowOtpInput(true);
      toast.success('Kode OTP dikirim ke WhatsApp');
    } catch (e) {
      toast.error('Gagal mengirim OTP. Cek nomor atau server.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (otpCode === generatedOtp) {
      const updates: any = {};
      if (verifyingStatus === 'phone') {
        updates.phone = formData.phone;
        updates.isPhoneVerified = true;
      } else {
        updates.danaNumber = formData.danaNumber;
        updates.isDanaVerified = true;
      }
      
      await handleUpdateProfile(updates);
      setShowOtpInput(false);
      setVerifyingStatus('none');
      setOtpCode('');
      toast.success('Verifikasi Berhasil!');
    } else {
      toast.error('Kode OTP salah');
    }
  };

  const handleIdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    // In a real app we'd upload to Storage. Here we'll use a data URL for simplicity in preview
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      await handleUpdateProfile({
        idFile: base64,
        verificationStatus: 'pending'
      });
      toast.success('ID diunggah, menunggu verifikasi admin');
    };
    reader.readAsDataURL(file);
  };
  
  const submitChangeRequest = async () => {
    if (!changeRequestData.number || !changeRequestData.name || !changeRequestData.reason) {
      toast.error('Lengkapi formulir pengajuan');
      return;
    }
    
    setLoading(true);
    try {
      const docRef = doc(db, 'users', user.uid);
      const request = {
        status: 'PENDING',
        reason: changeRequestData.reason,
        requestedAt: serverTimestamp(),
        newData: {
          type: changeRequestData.type,
          number: changeRequestData.number,
          name: changeRequestData.name,
        }
      };
      await updateDoc(docRef, { changeRequest: request });
      setProfile({ ...profile!, changeRequest: request as any });
      setShowChangeRequestModal(false);
      toast.success('Permohonan ubah data terkirim ke Admin');
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}`);
      toast.error('Gagal mengirim permohonan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      <button 
        onClick={onBack}
        className="mb-6 flex items-center gap-2 text-gray-400 hover:text-orange-500 transition-colors font-bold text-xs uppercase tracking-widest"
      >
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <div className="bg-white rounded-[40px] shadow-soft border border-gray-100 overflow-hidden">
        {/* Header */}
        <div className="bg-gray-900 h-32 relative">
          <div className="absolute -bottom-12 left-6 md:left-10 flex items-end gap-6 overflow-hidden max-w-full pr-6">
            <div className="relative shrink-0">
              <img 
                src={profile?.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.uid}`} 
                className="w-32 h-32 rounded-[32px] border-4 border-white bg-white object-cover"
                alt="Avatar"
              />
              <button className="absolute bottom-2 right-2 bg-orange-500 text-white p-2 rounded-xl shadow-lg border-2 border-white">
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <div className="pb-4">
              <h1 className="text-3xl font-black text-white">{profile?.name}</h1>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {profile?.isAdmin && (
                  <span className="bg-gradient-to-r from-red-600 to-orange-600 text-white text-[10px] font-black uppercase px-2 py-1 rounded-md flex items-center gap-1 shadow-sm">
                    <ShieldCheck className="w-3 h-3" /> Admin System
                  </span>
                )}
                {profile?.isLocationVerified && (
                  <span className="bg-green-500/20 text-green-400 text-[10px] font-black uppercase px-2 py-1 rounded-md border border-green-500/30 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Lokasi Aktif
                  </span>
                )}
                {profile?.verificationStatus === 'verified' ? (
                  <span className="bg-blue-500/20 text-blue-400 text-[10px] font-black uppercase px-2 py-1 rounded-md border border-blue-500/30 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Terverifikasi
                  </span>
                ) : profile?.verificationStatus === 'pending' ? (
                  <span className="bg-yellow-500/20 text-yellow-500 text-[10px] font-black uppercase px-2 py-1 rounded-md border border-yellow-500/30 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Menunggu Tinjauan
                  </span>
                ) : (
                  <span className="bg-gray-500/20 text-gray-400 text-[10px] font-black uppercase px-2 py-1 rounded-md border border-gray-500/30 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Belum Terverifikasi
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="pt-20 p-6 md:p-10 grid grid-cols-1 md:grid-cols-2 gap-10">
          {/* Left: General Info */}
          <div className="space-y-8">
            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Nama Lengkap</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 w-5 h-5" />
                <input 
                  type="text" 
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-orange-500 transition-colors"
                />
              </div>
              <button 
                onClick={() => handleUpdateProfile({ name: formData.name })}
                className="mt-2 text-xs font-bold text-orange-600"
              >
                Simpan Perubahan
              </button>
            </div>

            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Nomor WhatsApp</label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 w-5 h-5" />
                <input 
                  type="text" 
                  value={formData.phone}
                  disabled={profile?.isPhoneVerified}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="08123456789"
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-orange-500 transition-colors disabled:opacity-50"
                />
                {!profile?.isPhoneVerified && (
                  <button 
                    onClick={() => sendOtp('phone')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-orange-500 text-white text-[10px] font-bold px-3 py-2 rounded-xl"
                  >
                    Verifikasi
                  </button>
                )}
                {profile?.isPhoneVerified && <CheckCircle className="absolute right-4 top-1/2 -translate-y-1/2 text-green-500 w-5 h-5" />}
              </div>
              <p className="text-[10px] text-gray-400 mt-2 font-medium italic">Wajib untuk notifikasi transaksi & login.</p>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Metode Pembayaran (Rekening/Dana)</label>
                {profile?.paymentInfo && (
                  <button 
                    onClick={() => setShowChangeRequestModal(true)}
                    className="text-[10px] font-black text-orange-500 uppercase tracking-widest hover:underline"
                  >
                    Minta Ubah
                  </button>
                )}
              </div>
              <div className="relative">
                <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 w-5 h-5" />
                <input 
                  type="text" 
                  value={profile?.paymentInfo ? `${profile.paymentInfo.type}: ${profile.paymentInfo.number}` : formData.danaNumber}
                  disabled={!!profile?.paymentInfo}
                  onChange={(e) => setFormData({ ...formData, danaNumber: e.target.value })}
                  placeholder="08123456789"
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-orange-500 transition-colors disabled:bg-gray-100 disabled:text-gray-400"
                />
                {!profile?.paymentInfo && (
                  <button 
                    onClick={() => {
                        if (!formData.danaNumber) return toast.error('Isi nomor Dana/Rekening');
                        handleUpdateProfile({
                          paymentInfo: { type: 'DANA', number: formData.danaNumber, name: profile?.name || 'User' }
                        });
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-orange-50 text-orange-600 text-[10px] font-bold px-3 py-2 rounded-xl border border-orange-200"
                  >
                    Simpan
                  </button>
                )}
              </div>
              {profile?.changeRequest && profile.changeRequest.status === 'PENDING' && (
                <div className="mt-2 p-3 bg-yellow-50 rounded-xl border border-yellow-100 flex items-center gap-2">
                   <Clock className="w-3 h-3 text-yellow-600" />
                   <p className="text-[9px] text-yellow-700 font-bold uppercase tracking-widest">Menunggu Persetujuan Perubahan Data...</p>
                </div>
              )}
              <p className="text-[10px] text-gray-400 mt-2 font-medium italic">Data ini digunakan Admin untuk meneruskan saldo penjualan ke Anda.</p>
            </div>
          </div>

          {/* Right: ID & Location Verification */}
          <div className="space-y-8">
            <div className="bg-gray-50 rounded-[32px] p-8 border border-gray-100">
              <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
                <Shield className="text-orange-500 w-5 h-5" />
                Verifikasi Identitas
              </h3>
              <p className="text-xs text-gray-500 mb-6 leading-relaxed">
                Unggah foto Kartu Identitas (KTP, Kartu Pelajar/KIA, atau SIM) untuk mendapatkan lencana Terverifikasi serta fitur Rekber.
              </p>

              <div className="bg-white border-2 border-dashed border-gray-200 rounded-3xl p-8 text-center relative overflow-hidden h-48 flex flex-col items-center justify-center">
                {profile?.idFile ? (
                  <div className="absolute inset-0">
                    <img src={profile.idFile} className="w-full h-full object-cover opacity-30" />
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
                      <CheckCircle className="w-10 h-10 text-green-500 mb-2" />
                      <p className="text-xs font-bold text-gray-700">Identitas Terunggah</p>
                      <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wider">Status: {profile.verificationStatus}</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <Upload className="w-10 h-10 text-gray-300 mb-4" />
                    <p className="text-sm font-bold text-gray-400 mb-1">Klik untuk unggah foto</p>
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={handleIdUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </>
                )}
              </div>
            </div>

            <div className="bg-blue-50 rounded-[32px] p-8 border border-blue-100 ring-2 ring-blue-500/10">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xl font-bold flex items-center gap-2 text-blue-900">
                  <MapPin className="text-blue-500 w-5 h-5" />
                  Akses Lokasi <span className="bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded ml-1 font-black">WAJIB</span>
                </h3>
              </div>
              <p className="text-xs text-blue-700 font-bold mb-6 leading-relaxed">
                <AlertCircle className="w-3 h-3 inline-block -mt-1 mr-1" />
                Sesuai kebijakan terbaru, akses lokasi wajib aktif untuk membuka fitur beli & pasang iklan (Sellers/Buyers).
              </p>

              {profile?.isLocationVerified ? (
                <div className="bg-white p-4 rounded-2xl flex items-center gap-4">
                   <div className="bg-green-100 p-3 rounded-xl text-green-600">
                      <Check className="w-6 h-6" />
                   </div>
                   <div>
                      <p className="text-sm font-bold text-gray-900">Lokasi Diverifikasi</p>
                      <p className="text-[10px] text-gray-400 uppercase font-black">Lat: {profile.location?.latitude.toFixed(4)}, Lng: {profile.location?.longitude.toFixed(4)}</p>
                   </div>
                </div>
              ) : (
                <button 
                  onClick={requestLocation}
                  disabled={loading}
                  className="w-full bg-blue-500 text-white font-black py-4 rounded-2xl hover:bg-blue-600 transition-all flex items-center justify-center gap-2"
                >
                  {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <><MapPin className="w-5 h-5" /> IZINKAN AKSES LOKASI</>}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* CHANGE REQUEST MODAL */}
      <AnimatePresence>
        {showChangeRequestModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-md rounded-[40px] p-10 shadow-2xl"
            >
              <h3 className="text-2xl font-black text-gray-900 mb-2">Ubah Data Pembayaran</h3>
              <p className="text-gray-400 text-xs mb-8">Data pembayaran dikunci untuk keamanan. Silakan ajukan alasan perubahan kepada Admin.</p>
              
              <div className="space-y-4 mb-8">
                <div className="flex gap-2">
                  <button 
                    onClick={() => setChangeRequestData({...changeRequestData, type: 'DANA'})}
                    className={`flex-1 py-3 rounded-xl text-xs font-bold border transition-all ${changeRequestData.type === 'DANA' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-400 border-gray-100'}`}
                  >
                    DANA
                  </button>
                  <button 
                    onClick={() => setChangeRequestData({...changeRequestData, type: 'BANK'})}
                    className={`flex-1 py-3 rounded-xl text-xs font-bold border transition-all ${changeRequestData.type === 'BANK' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-400 border-gray-100'}`}
                  >
                    BANK
                  </button>
                </div>
                <input 
                  type="text" 
                  placeholder="Nomor Rekening / Dana"
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-orange-500"
                  value={changeRequestData.number}
                  onChange={(e) => setChangeRequestData({...changeRequestData, number: e.target.value})}
                />
                <input 
                  type="text" 
                  placeholder="Nama Pemilik Rekening"
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-orange-500"
                  value={changeRequestData.name}
                  onChange={(e) => setChangeRequestData({...changeRequestData, name: e.target.value})}
                />
                <textarea 
                  placeholder="Alasan perubahan data (Contoh: Ganti nomor dana)..."
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-orange-500 min-h-24 text-sm"
                  value={changeRequestData.reason}
                  onChange={(e) => setChangeRequestData({...changeRequestData, reason: e.target.value})}
                />
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={submitChangeRequest} 
                  disabled={loading}
                  className="flex-1 bg-orange-500 text-white font-bold py-4 rounded-3xl disabled:opacity-50"
                >
                  AJUKAN PERUBAHAN
                </button>
                <button onClick={() => setShowChangeRequestModal(false)} className="px-6 bg-gray-100 text-gray-400 font-bold rounded-3xl">BATAL</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* OTP POPUP */}
      {showOtpInput && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative bg-white w-full max-w-sm rounded-[40px] p-10 text-center shadow-2xl"
          >
            <div className="bg-orange-100 text-orange-500 w-16 h-16 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <Phone className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-gray-900 mb-2">Input Kode OTP</h3>
            <p className="text-gray-500 text-sm mb-8">
              Masukkan 6 digit kode yang kami kirimkan ke WhatsApp Anda.
            </p>
            
            <input 
              type="text" 
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="000000"
              className="w-full bg-gray-100 border-none rounded-2xl py-4 text-center text-2xl font-black tracking-[0.5em] outline-none mb-6 focus:ring-2 focus:ring-orange-500"
            />

            <div className="flex gap-4">
              <button 
                onClick={verifyOtp}
                className="flex-1 btn-primary py-4 rounded-2xl font-black"
              >
                SUBMIT
              </button>
              <button 
                onClick={() => setShowOtpInput(false)}
                className="bg-gray-100 text-gray-400 p-4 rounded-2xl"
              >
                <RefreshCw className="w-6 h-6" />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
