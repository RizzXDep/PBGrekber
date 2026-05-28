import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Tag, ArrowUpDown, Check, X, ShieldCheck, ShoppingCart, 
  ChevronRight, ListFilter, AlertCircle, Sparkles, Filter, Info
} from 'lucide-react';
import { 
  collection, query, getDocs, where, addDoc, 
  updateDoc, doc, serverTimestamp, getDoc, orderBy 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserProfile, Listing } from '../types';
import toast from 'react-hot-toast';

interface Negotiation {
  id: string;
  listingId: string;
  listingTitle: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  offeredPrice: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: any;
}

interface NegotiationsProps {
  user: any;
  profile: UserProfile | null;
  onNavigate: (page: string) => void;
  onJoinRoom?: (id: string) => void;
}

export default function Negotiations({ user, profile, onNavigate, onJoinRoom }: NegotiationsProps) {
  const [activeTab, setActiveTab] = useState<'seller' | 'buyer' | 'browse'>('seller');
  const [negotiations, setNegotiations] = useState<Negotiation[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filtering & Sorting states
  const [selectedListingFilter, setSelectedListingFilter] = useState<string>('all');
  const [priceSortOrder, setPriceSortOrder] = useState<'desc' | 'asc'>('desc');
  
  // New Bid state on browser tab
  const [biddingListing, setBiddingListing] = useState<Listing | null>(null);
  const [customBidAmount, setCustomBidAmount] = useState<string>('');

  useEffect(() => {
    if (!user) {
      toast.error('Silakan login terlebih dahulu');
      onNavigate('login');
      return;
    }
    fetchData();
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch listings
      const listSnap = await getDocs(collection(db, 'listings'));
      const activeListings = listSnap.docs.map(d => ({ id: d.id, ...d.data() } as Listing));
      setListings(activeListings);

      // 2. Fetch negotiations separately for Buyer and Seller to comply with Firestore Security Rules
      const buyerQuery = query(collection(db, 'negotiations'), where('buyerId', '==', user.uid));
      const sellerQuery = query(collection(db, 'negotiations'), where('sellerId', '==', user.uid));

      const [buyerSnap, sellerSnap] = await Promise.all([
        getDocs(buyerQuery),
        getDocs(sellerQuery)
      ]);

      const buyerNegos = buyerSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Negotiation));
      const sellerNegos = sellerSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Negotiation));

      // Merge and remove duplicates (if any)
      const combined = [...buyerNegos];
      sellerNegos.forEach(s => {
        if (!combined.some(c => c.id === s.id)) {
          combined.push(s);
        }
      });

      setNegotiations(combined);
    } catch (e) {
      console.error(e);
      toast.error('Gagal mengambil data negosiasi');
    } finally {
      setLoading(false);
    }
  };

  const calculateAdminFee = (price: number) => {
    // Dynamic rule: 1% of negotiated price + Rp 5.000 flat
    return Math.round(price * 0.01 + 5000);
  };

  // Seller Action: Approve Bid
  const handleApproveBid = async (nego: Negotiation) => {
    if (!window.confirm(`Apakah Anda yakin ingin menyetujui penawaran harga Rp ${nego.offeredPrice.toLocaleString('id-ID')}?`)) return;
    try {
      const negoRef = doc(db, 'negotiations', nego.id);
      await updateDoc(negoRef, { status: 'APPROVED' });
      toast.success('Harga penawaran disetujui! Pembeli sekarang dapat melanjutkan ke rekber.');
      await fetchData();
    } catch (e) {
      toast.error('Gagal menyetujui penawaran');
    }
  };

  // Seller Action: Reject Bid
  const handleRejectBid = async (nego: Negotiation) => {
    if (!window.confirm('Tolak penawaran harga ini?')) return;
    try {
      const negoRef = doc(db, 'negotiations', nego.id);
      await updateDoc(negoRef, { status: 'REJECTED' });
      toast.success('Penawaran ditolak');
      await fetchData();
    } catch (e) {
      toast.error('Gagal menolak penawaran');
    }
  };

  // Buyer Action: Create transaction room from approved negotiation
  const handleInitiateNegotiatedEscrow = async (nego: Negotiation) => {
    if (profile?.verificationStatus !== 'verified' || !profile?.isLocationVerified) {
      toast.error('Verifikasi Identitas & Lokasi Wajib!', {
        duration: 4000,
        icon: '🔒'
      });
      return;
    }

    try {
      const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const finalPrice = nego.offeredPrice;
      const finalFee = calculateAdminFee(finalPrice);
      const totalAmount = finalPrice + finalFee;

      const transactionData = {
        buyerId: user.uid,
        sellerId: nego.sellerId,
        listingId: nego.listingId,
        price: finalPrice,
        fee: finalFee,
        amount: totalAmount,
        roomCode,
        status: 'WAITING',
        paymentStatus: 'unpaid',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, 'transactions'), transactionData);
      toast.success('Ruang Escrow Ternegosiasi Berhasil Dibuat!', { icon: '🚀' });
      if (onJoinRoom) {
        onJoinRoom(docRef.id);
      } else {
        onNavigate('dashboard');
      }
    } catch (e) {
      console.error(e);
      toast.error('Gagal membuat transaksi dari hasil nego');
    }
  };

  // Submit Bid for a game listing
  const handleSubmitBid = async (listing: Listing) => {
    const bidValue = parseInt(customBidAmount.replace(/\D/g, ''));
    if (!bidValue || isNaN(bidValue)) {
      toast.error('Masukkan nominal tawar yang valid!');
      return;
    }
    if (bidValue >= listing.basePrice) {
      toast.error('Harga tawar harus lebih rendah dari harga awal listing!');
      return;
    }
    if (bidValue < 10000) {
      toast.error('Minimal harga tawar adalah Rp 10.000!');
      return;
    }

    try {
      // Avoid duplicate pending offer
      const duplicate = negotiations.find(
        n => n.listingId === listing.id && n.buyerId === user.uid && n.status === 'PENDING'
      );
      if (duplicate) {
        toast.error('Anda sudah memiliki penawaran pending untuk produk ini.');
        return;
      }

      await addDoc(collection(db, 'negotiations'), {
        listingId: listing.id,
        listingTitle: listing.title,
        buyerId: user.uid,
        buyerName: profile?.name || 'Anonim',
        sellerId: listing.sellerId,
        offeredPrice: bidValue,
        status: 'PENDING',
        createdAt: serverTimestamp()
      });

      toast.success('Berhasil mengirimkan penawaran harga. Menunggu konfirmasi Seller!');
      setBiddingListing(null);
      setCustomBidAmount('');
      fetchData();
    } catch (e) {
      toast.error('Gagal mengirimkan nego');
    }
  };

  // Filter negotiations based on profile role, selected filters, and sorting
  const sellerNegos = negotiations
    .filter(n => n.sellerId === user.uid)
    .filter(n => selectedListingFilter === 'all' || n.listingId === selectedListingFilter)
    .sort((a, b) => {
      return priceSortOrder === 'desc' 
        ? b.offeredPrice - a.offeredPrice 
        : a.offeredPrice - b.offeredPrice;
    });

  const buyerNegos = negotiations.filter(n => n.buyerId === user.uid);

  // Filter listings suitable for negotiation (not owned by user, and active)
  const negotiableListings = listings.filter(l => l.sellerId !== user.uid && l.status !== 'sold');

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="text-center md:text-left mb-10">
        <h1 className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight flex items-center justify-center md:justify-start gap-3">
          <Tag className="w-8 h-8 text-orange-500" />
          <span>Sistem Nego Harga</span>
        </h1>
        <p className="text-gray-400 font-bold uppercase tracking-widest text-xs mt-2">
          Pusat Penawaran Rekber Terintegrasi
        </p>
      </div>

      {/* Tabs Menu */}
      <div className="flex bg-gray-100 p-1.5 rounded-full max-w-lg mb-10 mx-auto md:mx-0">
        <button 
          onClick={() => setActiveTab('seller')}
          className={`flex-1 py-3 text-center rounded-full text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'seller' ? 'bg-white text-gray-950 shadow-soft' : 'text-gray-400 hover:text-gray-800'}`}
        >
          Nego Masuk (Seller)
        </button>
        <button 
          onClick={() => setActiveTab('buyer')}
          className={`flex-1 py-3 text-center rounded-full text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'buyer' ? 'bg-white text-gray-950 shadow-soft' : 'text-gray-400 hover:text-gray-800'}`}
        >
          Nego Saya (Buyer)
        </button>
        <button 
          onClick={() => setActiveTab('browse')}
          className={`flex-1 py-3 text-center rounded-full text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'browse' ? 'bg-white text-gray-950 shadow-soft' : 'text-gray-400 hover:text-gray-800'}`}
        >
          Gabung Nego
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center p-20 gap-4">
          <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-400 font-bold animate-pulse">Menghubungkan Data Negosiasi...</p>
        </div>
      ) : (
        <div>
          {/* TAB 1: SELLER VIEW (INCOMING BIDS) */}
          {activeTab === 'seller' && (
            <div>
              {/* Toolbar filters */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white p-6 rounded-3xl shadow-soft border border-gray-100 mb-8">
                <div className="flex items-center gap-3">
                  <ListFilter className="w-5 h-5 text-gray-400" />
                  <span className="font-bold text-gray-900 text-sm uppercase">Saring & Urutkan</span>
                </div>
                <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
                  <select 
                    value={selectedListingFilter}
                    onChange={(e) => setSelectedListingFilter(e.target.value)}
                    className="flex-1 md:flex-none border border-gray-150 rounded-2xl px-4 py-2.5 text-sm bg-gray-50 font-medium"
                  >
                    <option value="all">Semua Akun Milik Anda</option>
                    {listings.filter(l => l.sellerId === user.uid).map(l => (
                      <option key={l.id} value={l.id}>{l.title}</option>
                    ))}
                  </select>

                  <button 
                    onClick={() => setPriceSortOrder(t => t === 'desc' ? 'asc' : 'desc')}
                    className="flex items-center gap-2 bg-orange-50 text-orange-600 border border-orange-100 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider hover:bg-orange-100 transition-colors"
                  >
                    <ArrowUpDown className="w-4 h-4" />
                    Harga: {priceSortOrder === 'desc' ? 'Tertinggi KE Terendah' : 'Terendah KE Tertinggi'}
                  </button>
                </div>
              </div>

              {sellerNegos.length === 0 ? (
                <div className="bg-white rounded-[40px] p-20 text-center border border-gray-100 shadow-soft max-w-3xl mx-auto flex flex-col items-center gap-4">
                  <AlertCircle className="w-16 h-16 text-gray-300" />
                  <h3 className="text-2xl font-black text-gray-900">Belum Ada Nego Masuk</h3>
                  <p className="text-gray-500 text-sm max-w-md">Aktifkan promosi atau bagikan link dagangan Anda agar calon pembeli mengajukan tawar harga ke sini.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {sellerNegos.map(nego => {
                    const matchedListing = listings.find(l => l.id === nego.listingId);
                    return (
                      <motion.div 
                        key={nego.id}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white rounded-[32px] border border-gray-100 p-6 shadow-soft flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest">
                              Bids Offer
                            </span>
                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${nego.status === 'APPROVED' ? 'bg-green-100 text-green-600' : nego.status === 'REJECTED' ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}>
                              {nego.status}
                            </span>
                          </div>

                          <h4 className="font-black text-lg text-gray-900 tracking-tight mb-1">{nego.listingTitle}</h4>
                          <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-4">
                            Oleh Buyer: {nego.buyerName}
                          </p>

                          <div className="space-y-2 bg-gray-50 p-4 rounded-2xl mb-6">
                            <div className="flex justify-between text-xs font-bold text-gray-400 uppercase">
                              <span>Harga Awal / Base:</span>
                              <span>Rp {matchedListing?.basePrice.toLocaleString('id-ID') || '-'}</span>
                            </div>
                            <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                              <span className="text-sm font-black text-gray-900 uppercase">Ditawar:</span>
                              <span className="text-xl font-black text-orange-500">Rp {nego.offeredPrice.toLocaleString('id-ID')}</span>
                            </div>
                          </div>
                        </div>

                        {nego.status === 'PENDING' && (
                          <div className="flex gap-3">
                            <button 
                              onClick={() => handleApproveBid(nego)}
                              className="flex-1 bg-green-500 text-white rounded-xl py-3 text-xs font-black uppercase tracking-wider hover:bg-green-600 transition-colors flex items-center justify-center gap-2"
                            >
                              <Check className="w-4 h-4" /> Setuju
                            </button>
                            <button 
                              onClick={() => handleRejectBid(nego)}
                              className="flex-1 bg-red-50 text-red-500 rounded-xl py-3 text-xs font-black uppercase tracking-wider hover:bg-red-100 transition-colors flex items-center justify-center gap-2"
                            >
                              <X className="w-4 h-4" /> Tolak
                            </button>
                          </div>
                        )}
                        {nego.status === 'APPROVED' && (
                          <div className="bg-green-50 text-green-700 p-3 rounded-xl text-center text-xs font-bold uppercase tracking-wide">
                            Penawaran Telah Disetujui
                          </div>
                        )}
                        {nego.status === 'REJECTED' && (
                          <div className="bg-red-50 text-red-600 p-3 rounded-xl text-center text-xs font-bold uppercase tracking-wide">
                            Penawaran Telah Ditolak
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: BUYER VIEW (MY BIDS) */}
          {activeTab === 'buyer' && (
            <div>
              {buyerNegos.length === 0 ? (
                <div className="bg-white rounded-[40px] p-20 text-center border border-gray-100 shadow-soft max-w-3xl mx-auto flex flex-col items-center gap-4">
                  <AlertCircle className="w-16 h-16 text-gray-300" />
                  <h3 className="text-2xl font-black text-gray-900">Belum Ada Tawar Menawar</h3>
                  <p className="text-gray-500 text-sm max-w-md">Buka tab "Gabung Nego" atau Marketplace lalu tawar produk game incaran Anda untuk mendapatkan harga termurah.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {buyerNegos.map(nego => {
                    const matchedListing = listings.find(l => l.id === nego.listingId);
                    return (
                      <motion.div 
                        key={nego.id}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white rounded-[32px] border border-gray-100 p-6 shadow-soft flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <span className="bg-orange-50 text-orange-600 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest">
                              Nego Keluar
                            </span>
                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${nego.status === 'APPROVED' ? 'bg-green-100 text-green-600' : nego.status === 'REJECTED' ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}>
                              {nego.status}
                            </span>
                          </div>

                          <h4 className="font-black text-lg text-gray-900 tracking-tight mb-4">{nego.listingTitle}</h4>

                          <div className="space-y-2 bg-gray-50 p-4 rounded-2xl mb-6">
                            <div className="flex justify-between text-xs font-bold text-gray-400 uppercase">
                              <span>Harga Awal:</span>
                              <span>Rp {matchedListing?.basePrice.toLocaleString('id-ID') || '-'}</span>
                            </div>
                            <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                              <span className="text-sm font-black text-gray-950 uppercase">Tawaran Anda:</span>
                              <span className="text-xl font-black text-orange-500">Rp {nego.offeredPrice.toLocaleString('id-ID')}</span>
                            </div>
                          </div>
                        </div>

                        {nego.status === 'APPROVED' && (
                          <div className="space-y-3">
                            <div className="flex items-start gap-2 bg-green-50 p-3 rounded-2xl border border-green-100 mb-2">
                              <Sparkles className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                              <p className="text-[10px] text-green-800 leading-tight">
                                Penawaran disetujui! Anda mendapatkan diskon harga. Segera bayar di bawah ini.
                              </p>
                            </div>
                            <button 
                              onClick={() => handleInitiateNegotiatedEscrow(nego)}
                              className="w-full bg-orange-500 text-white font-black py-3 rounded-2xl text-xs uppercase tracking-widest hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-orange-100"
                            >
                              <ShoppingCart className="w-4 h-4" /> Mulai Transaksi Rekber (Nego)
                            </button>
                          </div>
                        )}

                        {nego.status === 'PENDING' && (
                          <div className="bg-orange-50/50 text-orange-700 p-4 rounded-2xl border border-orange-100 flex items-center gap-2">
                            <Info className="w-4 h-4 text-orange-500 flex-shrink-0" />
                            <p className="text-[10px] text-orange-600 leading-tight">
                              Menunggu konfirmasi pemilik akun. Anda akan dihubungi setelah ada respons.
                            </p>
                          </div>
                        )}

                        {nego.status === 'REJECTED' && (
                          <div className="bg-red-50 text-red-600 p-3 rounded-xl text-center text-xs font-extrabold uppercase tracking-wide">
                            Penawaran Ditolak Oleh Seller
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: BROWSE AND JOIN ACTIVE NEGOTIATION */}
          {activeTab === 'browse' && (
            <div>
              <div className="bg-blue-50/70 rounded-3xl p-6 border border-blue-100 max-w-4xl mb-8 flex items-start gap-4">
                <Sparkles className="w-6 h-6 text-blue-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-black text-blue-950 uppercase text-xs tracking-wider mb-1">Daftar Pasar Penawaran Terbuka</h4>
                  <p className="text-xs text-blue-800 leading-normal">
                    Ingin membeli akun gaming dengan harga penawaran sendiri? Anda bisa memilih salah satu akun game di bawah ini dan langsung mengirimkan penawaran tawar harga (Bidding Offer) sesuai budget Anda. Penawaran Anda akan langsung dievaluasi oleh penjual di dasbor rekber.
                  </p>
                </div>
              </div>

              {negotiableListings.length === 0 ? (
                <div className="bg-white rounded-[40px] p-20 text-center border border-gray-100 shadow-soft max-w-3xl mx-auto flex flex-col items-center gap-4">
                  <AlertCircle className="w-16 h-16 text-gray-300" />
                  <h3 className="text-2xl font-black text-gray-900">Belum Ada Barang Dagangan</h3>
                  <p className="text-gray-500 text-sm">Tidak ada barang lain untuk ditawar saat ini.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {negotiableListings.map(listing => (
                    <div 
                      key={listing.id}
                      className="bg-white rounded-[32px] border border-gray-100 p-6 shadow-soft flex flex-col justify-between"
                    >
                      <div>
                        {listing.photos && listing.photos[0] ? (
                          <div className="relative rounded-2xl overflow-hidden aspect-video border border-gray-100 mb-4 bg-gray-50">
                            <img src={listing.photos[0]} alt={listing.title} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="relative rounded-2xl overflow-hidden aspect-video border border-gray-100 mb-4 bg-gray-100 flex items-center justify-center">
                            <Tag className="w-10 h-10 text-gray-300" />
                          </div>
                        )}

                        <h4 className="font-black text-base text-gray-950 truncate tracking-tight mb-1">{listing.title}</h4>
                        <p className="text-xs text-gray-400 capitalize mb-4">Harga Awal: <span className="font-black text-gray-800">Rp {listing.basePrice.toLocaleString('id-ID')}</span></p>
                      </div>

                      <button 
                        onClick={() => {
                          setBiddingListing(listing);
                          setCustomBidAmount('');
                        }}
                        className="w-full bg-gray-900 text-white font-black py-3 rounded-2xl text-xs uppercase tracking-widest hover:bg-orange-500 hover:shadow-lg transition-all"
                      >
                        Ikut Nego Ini
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* BID DIALOG OVERLAY */}
      <AnimatePresence>
        {biddingListing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] w-full max-w-md p-10 shadow-2xl relative"
            >
              <button 
                onClick={() => setBiddingListing(null)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-6 h-6 text-gray-400" />
              </button>

              <Tag className="w-12 h-12 text-orange-500 mb-4" />
              <h3 className="text-2xl font-black text-gray-950 tracking-tight leading-none mb-2">Tawar Harga Produk</h3>
              <p className="text-gray-400 text-xs mb-6">Ajukan tawar harga yang sesuai untuk game <span className="font-black text-gray-700">"{biddingListing.title}"</span>.</p>

              <div className="bg-gray-50 p-4 rounded-2xl space-y-2 mb-6">
                <div className="flex justify-between text-xs text-gray-400 font-bold uppercase">
                  <span>Harga Jual Lapak:</span>
                  <span>Rp {biddingListing.basePrice.toLocaleString('id-ID')}</span>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div>
                  <label className="text-[10px] text-gray-400 font-black uppercase tracking-widest block mb-2">Nominal Tawaran Anda (Rupiah)</label>
                  <input 
                    type="text" 
                    placeholder="Contoh: 150.000"
                    className="w-full bg-gray-100 text-gray-900 text-lg font-black border border-transparent rounded-2xl px-5 py-4 focus:bg-white focus:ring-2 focus:ring-orange-500 outline-none"
                    value={customBidAmount}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      if (digits) {
                        setCustomBidAmount(parseInt(digits).toLocaleString('id-ID'));
                      } else {
                        setCustomBidAmount('');
                      }
                    }}
                  />
                  <span className="text-[9px] font-bold text-gray-400 mt-1 uppercase block tracking-wide">Note: Tawar harga harus lebih kecil dari harga awal seller</span>
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => handleSubmitBid(biddingListing)}
                  className="flex-1 bg-orange-500 text-white font-black py-4 rounded-2xl text-xs uppercase tracking-widest hover:bg-orange-600 transition-colors shadow-lg shadow-orange-100"
                >
                  KIRIM NEGO
                </button>
                <button 
                  onClick={() => setBiddingListing(null)}
                  className="px-6 bg-gray-150 text-gray-400 font-bold rounded-2xl text-xs uppercase"
                >
                  BATAL
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
