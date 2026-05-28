import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Mail, Lock, ShieldCheck, ArrowRight, 
  Eye, EyeOff, Github
} from 'lucide-react';
import { 
  signInWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider 
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import toast from 'react-hot-toast';

interface LoginProps {
  onNavigate: (page: string) => void;
}

export default function Login({ onNavigate }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      toast.success('Selamat Datang Kembali!');
      onNavigate('home');
    } catch (e: any) {
      console.error('Login error:', e);
      if (e.code === 'auth/operation-not-allowed') {
        toast.error('Provider email/password tidak aktif di Firebase Console.');
      } else if (e.code === 'auth/wrong-password' || e.code === 'auth/user-not-found' || e.code === 'auth/invalid-credential') {
        toast.error('Email atau password salah. Silakan periksa kembali.');
      } else if (e.code === 'auth/invalid-email') {
        toast.error('Format email tidak valid.');
      } else if (e.code === 'auth/user-disabled') {
        toast.error('Akun Anda telah dinonaktifkan oleh Admin.');
      } else if (e.code === 'auth/too-many-requests') {
        toast.error('Terlalu banyak percobaan masuk yang gagal. Silakan coba lagi nanti.');
      } else {
        toast.error(e.message || 'Gagal masuk. Silakan coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  };

  const loginGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast.success('Login Berhasil!');
      onNavigate('home');
    } catch (e: any) {
      toast.error('Gagal login dengan Google');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-20 flex flex-col md:flex-row items-center justify-center gap-20">
      <div className="hidden md:block w-1/2">
        <motion.div
           initial={{ opacity: 0, x: -50 }}
           animate={{ opacity: 1, x: 0 }}
        >
          <div className="bg-orange-500 text-white p-4 rounded-3xl w-16 h-16 flex items-center justify-center mb-8 shadow-xl shadow-orange-100">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-6xl font-black text-gray-900 leading-tight mb-6">Akses Keamanan <br /><span className="text-orange-500">PBG Rekber</span></h1>
          <p className="text-gray-500 text-xl max-w-md leading-relaxed">
            Masuk untuk melanjutkan transaksi amanmu. Semua aktivitas dipantau sistem Escrow 24/7.
          </p>
        </motion.div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white w-full max-w-md p-8 md:p-12 rounded-[32px] md:rounded-[48px] shadow-soft border border-gray-100"
      >
        <h2 className="text-3xl font-black text-gray-900 mb-2">Masuk</h2>
        <p className="text-gray-400 text-sm mb-10 font-bold uppercase tracking-widest">Gunakan Akun Terdaftar</p>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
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

          <div>
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 px-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 w-5 h-5" />
              <input 
                type={showPass ? 'text' : 'password'} 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="********"
                className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-12 outline-none focus:border-orange-500 transition-colors font-medium"
                required
              />
              <button 
                type="button" 
                onClick={() => setShowPass(!showPass)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300"
              >
                {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full btn-primary !py-5 !rounded-[24px] mt-4"
          >
            {loading ? 'MODERATING...' : 'SIGN IN NOW'} <ArrowRight className="w-5 h-5" />
          </button>
        </form>

        <div className="relative my-10">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-100"></div>
          </div>
          <div className="relative flex justify-center text-xs uppercase font-black text-gray-300">
            <span className="bg-white px-4">OR CONTINUE WITH</span>
          </div>
        </div>

        <button 
          onClick={loginGoogle}
          className="w-full flex items-center justify-center gap-3 bg-gray-50 py-4 rounded-2xl font-bold text-gray-600 hover:bg-gray-100 transition-all border border-gray-100"
        >
          <img src="https://www.svgrepo.com/show/355037/google.svg" className="w-5 h-5" />
          Google Authentication
        </button>

        <p className="mt-8 text-center text-gray-400 font-medium">
          Belum punya akun? <button onClick={() => onNavigate('register')} className="text-orange-500 font-bold hover:underline">Daftar sekarang</button>
        </p>
      </motion.div>
    </div>
  );
}
