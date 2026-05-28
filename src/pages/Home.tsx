import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Shield, Zap, Lock, CreditCard, ArrowRight, Star, ShoppingCart, ArrowUpRight } from 'lucide-react';
import { collection, query, limit, getDocs, orderBy, where, or } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Listing, UserProfile, Transaction } from '../types';
import ListingCard from '../components/ListingCard';

interface HomeProps {
  onNavigate: (page: string) => void;
  user: any;
  profile: UserProfile | null;
  isDashboard?: boolean;
  onJoinRoom?: (transactionId: string) => void;
}

export default function Home({ onNavigate, user, profile, isDashboard, onJoinRoom }: HomeProps) {
  const [featuredListings, setFeaturedListings] = useState<Listing[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        if (isDashboard && user) {
          // Fetch user transactions (buyer or seller)
          const q = query(
            collection(db, 'transactions'),
            or(where('buyerId', '==', user.uid), where('sellerId', '==', user.uid)),
            orderBy('createdAt', 'desc')
          );
          const snapshot = await getDocs(q);
          setTransactions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
        } else {
          // Fetch featured listings
          const q = query(collection(db, 'listings'), where('status', '==', 'available'), limit(4));
          const snapshot = await getDocs(q);
          setFeaturedListings(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Listing)));
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [isDashboard, user]);

  if (isDashboard && user) {
    const activeTx = transactions.filter(tx => tx.status !== 'COMPLETED' && tx.status !== 'CANCELLED');
    const completedTx = transactions.filter(tx => tx.status === 'COMPLETED');
    const totalSales = transactions
      .filter(tx => tx.sellerId === user.uid && tx.status === 'COMPLETED')
      .reduce((sum, tx) => sum + tx.amount, 0);

    return (
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-8 mb-12 text-center md:text-left">
          <div className="flex-1">
            <h1 className="text-3xl md:text-4xl font-black text-gray-900 mb-2">Halo, {profile?.name}!</h1>
            <p className="text-gray-500 text-sm md:text-base">Selamat datang di dashboard PBG Rekber. Pantau semua transaksimu di sini.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
            <button 
              onClick={() => onNavigate('marketplace')}
              className="btn-primary"
            >
              Cari Akun Baru
            </button>
            <button 
              className="btn-secondary"
              onClick={() => onNavigate('create-listing')}
            >
              Jual Akun
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white p-6 rounded-3xl shadow-soft border border-gray-100">
            <div className="bg-blue-50 text-blue-600 w-12 h-12 rounded-2xl flex items-center justify-center mb-4">
              <Zap className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-1">Transaksi Aktif</h3>
            <span className="text-3xl font-black text-gray-900">{activeTx.length}</span>
          </div>
          <div className="bg-white p-6 rounded-3xl shadow-soft border border-gray-100">
            <div className="bg-green-50 text-green-600 w-12 h-12 rounded-2xl flex items-center justify-center mb-4">
              <Star className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-1">Total Selesai</h3>
            <span className="text-3xl font-black text-gray-900">{completedTx.length}</span>
          </div>
          <div className="bg-white p-6 rounded-3xl shadow-soft border border-gray-100">
            <div className="bg-orange-50 text-orange-600 w-12 h-12 rounded-2xl flex items-center justify-center mb-4">
              <CreditCard className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-1">Total Penjualan</h3>
            <span className="text-3xl font-black text-gray-900">Rp {totalSales.toLocaleString()}</span>
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-soft border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex justify-between items-center">
            <h3 className="text-lg font-bold">Riwayat Transaksi</h3>
            <span className="text-sm text-gray-400 font-medium">Aktual</span>
          </div>
          
          {loading ? (
            <div className="p-12 text-center animate-pulse">Memuat transaksi...</div>
          ) : transactions.length > 0 ? (
            <>
              {/* Desktop View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 tracking-widest">ID / Item</th>
                      <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 tracking-widest">Harga</th>
                      <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 tracking-widest">Status</th>
                      <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 tracking-widest">Peran</th>
                      <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 tracking-widest text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-orange-500">
                              <ShoppingCart className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="font-bold text-sm text-gray-900">#{tx.id.substring(0, 8)}</div>
                              <div className="text-[10px] text-gray-400">{tx.createdAt?.toDate ? tx.createdAt.toDate().toLocaleDateString('id-ID') : '...'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-bold text-sm">Rp {tx.amount?.toLocaleString()}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                            tx.status === 'ACTIVE' ? 'bg-blue-100 text-blue-600' :
                            tx.status === 'COMPLETED' ? 'bg-green-100 text-green-600' :
                            tx.status === 'CANCELLED' ? 'bg-red-100 text-red-600' :
                            'bg-yellow-100 text-yellow-600'
                          }`}>
                            {tx.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                           <span className={`text-[10px] font-bold uppercase tracking-widest ${tx.buyerId === user.uid ? 'text-orange-500' : 'text-blue-500'}`}>
                             {tx.buyerId === user.uid ? 'Pembeli' : 'Penjual'}
                           </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button 
                            onClick={() => onJoinRoom?.(tx.id)}
                            className="inline-flex items-center gap-2 bg-gray-900 text-white text-[10px] font-black px-4 py-2 rounded-xl hover:bg-orange-500 transition-all uppercase tracking-widest"
                          >
                            Buka Room <ArrowUpRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile View */}
              <div className="md:hidden divide-y divide-gray-50">
                {transactions.map((tx) => (
                  <div key={tx.id} className="p-4 space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="flex gap-3">
                        <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-orange-500">
                          <ShoppingCart className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-bold text-sm text-gray-900">#{tx.id.substring(0, 8)}</div>
                          <div className="text-[10px] text-gray-400 font-bold uppercase">{tx.buyerId === user.uid ? 'Pembeli' : 'Penjual'}</div>
                        </div>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                        tx.status === 'ACTIVE' ? 'bg-blue-100 text-blue-600' :
                        tx.status === 'COMPLETED' ? 'bg-green-100 text-green-600' :
                        tx.status === 'CANCELLED' ? 'bg-red-100 text-red-600' :
                        'bg-yellow-100 text-yellow-600'
                      }`}>
                        {tx.status}
                      </span>
                    </div>
                    <div className="flex justify-between items-center bg-gray-50 p-3 rounded-2xl">
                      <div>
                        <p className="text-[9px] text-gray-400 font-black uppercase">Total Transaksi</p>
                        <p className="text-sm font-black text-gray-900">Rp {tx.amount?.toLocaleString()}</p>
                      </div>
                      <button 
                        onClick={() => onJoinRoom?.(tx.id)}
                        className="bg-gray-900 text-white p-2 rounded-xl"
                      >
                        <ArrowUpRight className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="p-12 text-center">
              <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="text-gray-300 w-8 h-8" />
              </div>
              <p className="text-gray-400 font-medium italic">Belum ada transaksi saat ini.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Hero Section */}
      <section className="pt-20 pb-32 px-6 overflow-hidden">
        <div className="max-w-7xl mx-auto relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 bg-orange-100 text-orange-600 px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest mb-6">
              <Shield className="w-4 h-4" />
              Platform Escrow Terpercaya
            </div>
            <h1 className="text-4xl sm:text-6xl md:text-8xl font-black text-gray-900 leading-[1.1] mb-8 tracking-tighter">
              Beli & Jual Akun <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-red-600">Teraman di Indonesia</span>
            </h1>
            <p className="text-xl text-gray-500 max-w-2xl mx-auto mb-12 leading-relaxed">
              Lindungi uangmu dengan sistem Escrow otomatis. Kami memegang dana hingga akun benar-benar dalam kekuasaanmu.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button 
                onClick={() => onNavigate('marketplace')}
                className="btn-primary w-full sm:w-auto"
              >
                Mulai Belanja Sekarang <ArrowRight className="w-5 h-5" />
              </button>
              <button 
                onClick={() => onNavigate('marketplace')}
                className="btn-secondary w-full sm:w-auto"
              >
                Lihat Marketplace
              </button>
            </div>
          </motion.div>
        </div>
        
        {/* Background Accents */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-orange-400/10 rounded-full blur-[120px] -z-10 translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-blue-400/10 rounded-full blur-[100px] -z-10 -translate-x-1/2 translate-y-1/2" />
      </section>

      {/* Features */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="space-y-4">
              <div className="bg-orange-50 text-orange-500 w-14 h-14 rounded-2xl flex items-center justify-center mb-6">
                <Lock className="w-7 h-7" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900">Sistem Escrow Berlapis</h3>
              <p className="text-gray-500 leading-relaxed">
                Dana pembeli akan diamankan di sistem kami sampai pembeli mengkonfirmasi bahwa akun sudah sesuai dan diamankan.
              </p>
            </div>
            <div className="space-y-4">
              <div className="bg-blue-50 text-blue-500 w-14 h-14 rounded-2xl flex items-center justify-center mb-6">
                <Zap className="w-7 h-7" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900">Verifikasi WA & DANA</h3>
              <p className="text-gray-500 leading-relaxed">
                Setiap pengguna wajib verifikasi nomor WhatsApp dan DANA untuk memastikan validitas identitas dalam bertransaksi.
              </p>
            </div>
            <div className="space-y-4">
              <div className="bg-green-50 text-green-500 w-14 h-14 rounded-2xl flex items-center justify-center mb-6">
                <Shield className="w-7 h-7" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900">ID Verification (KTP/Pelajar)</h3>
              <p className="text-gray-500 leading-relaxed">
                Fitur verifikasi ID fisik (KTP/Kartu Pelajar) memberikan lapisan kepercayaan ekstra antar member platform.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Items */}
      {!isDashboard && (
        <section className="py-24">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row items-end justify-between mb-12 gap-4">
              <div>
                <h2 className="text-4xl font-black text-gray-900 mb-2">Pilihan Akun Terpopuler</h2>
                <p className="text-gray-500">Cek rilisan terbaru dari seller terverifikasi kami.</p>
              </div>
              <button 
                onClick={() => onNavigate('marketplace')}
                className="text-orange-600 font-bold flex items-center gap-2 hover:gap-3 transition-all"
              >
                Lihat Semua <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="bg-white rounded-3xl h-80 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {featuredListings.map(listing => (
                  <ListingCard 
                    key={listing.id} 
                    listing={listing} 
                    onView={() => onNavigate('marketplace')} 
                    onViewSeller={() => onNavigate('marketplace')}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
