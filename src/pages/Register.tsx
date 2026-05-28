import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Mail, Lock, ShieldCheck, ArrowRight, 
  User, UserPlus
} from 'lucide-react';
import { 
  createUserWithEmailAndPassword, 
  updateProfile,
  signInWithPopup,
  GoogleAuthProvider
} from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';

interface RegisterProps {
  onNavigate: (page: string) => void;
}

export default function Register({ onNavigate }: RegisterProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      await updateProfile(user, { displayName: name });
      
      // Save profile to DB
      const isAdmin = email === 'rekberh1@gmail.com' || email.includes('admin@pbgrekber.com');
      
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        name,
        email,
        verificationStatus: 'unverified',
        isPhoneVerified: false,
        isDanaVerified: false,
        isAdmin,
        createdAt: new Date().toISOString(),
      });

      toast.success('Pendaftaran Berhasil! Silakan verifikasi data diri.');
      onNavigate('home');
    } catch (e: any) {
      if (e.code === 'auth/operation-not-allowed') {
        toast.error('Registrasi Email sedang dinonaktifkan Admin. Silakan gunakan Google Login.');
      } else {
        toast.error(e.message || 'Gagal mendaftar');
      }
    } finally {
      setLoading(false);
    }
  };

  const loginGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast.success('Pendaftaran / Login Berhasil!');
      onNavigate('home');
    } catch (e: any) {
      toast.error('Gagal daftar dengan Google');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-20 flex flex-col items-center justify-center">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white w-full max-w-xl p-8 md:p-16 rounded-[32px] md:rounded-[64px] shadow-soft border border-gray-100"
      >
        <div className="flex justify-center mb-8">
           <div className="bg-orange-100 text-orange-600 p-4 rounded-3xl">
             <UserPlus className="w-8 h-8" />
           </div>
        </div>
        
        <h2 className="text-4xl font-black text-gray-900 mb-2 text-center tracking-tight">Buat Akun Baru</h2>
        <p className="text-gray-400 text-sm mb-12 font-bold uppercase tracking-widest text-center">Join Komunitas PBG Rekber</p>

        <form onSubmit={handleRegister} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 px-1">Nama Lengkap</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 w-5 h-5" />
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: John Doe"
                className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-orange-500 transition-colors font-medium"
                required
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 px-1">Email Adress</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 w-5 h-5" />
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@pbgrekber.com"
                className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-orange-500 transition-colors font-medium"
                required
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 px-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 w-5 h-5" />
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 Karakter"
                className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 outline-none focus:border-orange-500 transition-colors font-medium"
                required
              />
            </div>
          </div>

          <div className="md:col-span-2 pt-4">
            <button 
              type="submit" 
              disabled={loading}
              className="w-full btn-primary !py-5 !rounded-[24px]"
            >
              {loading ? 'CREATING...' : 'REGISTER ACCOUNT'} <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </form>

        <div className="relative my-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-100"></div>
          </div>
          <div className="relative flex justify-center text-xs uppercase font-black text-gray-300">
            <span className="bg-white px-4">ATAU DAFTAR DENGAN</span>
          </div>
        </div>

        <button 
          onClick={loginGoogle}
          className="w-full flex items-center justify-center gap-3 bg-gray-50 py-4 rounded-2xl font-bold text-gray-600 hover:bg-gray-100 transition-all border border-gray-100"
        >
          <img src="https://www.svgrepo.com/show/355037/google.svg" className="w-5 h-5" />
          Google Authentication
        </button>

        <p className="mt-10 text-center text-gray-400 font-medium text-sm">
          Sudah punya akun? <button onClick={() => onNavigate('login')} className="text-orange-500 font-bold hover:underline">Masuk di sini</button>
        </p>
      </motion.div>
    </div>
  );
}
