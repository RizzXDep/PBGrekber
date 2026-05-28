import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, Filter, ChevronRight, X, ShieldCheck, 
  UserCheck, Image as ImageIcon, CreditCard,
  AlertTriangle, CheckCircle, Info, Tag
} from 'lucide-react';
import { collection, query, getDocs, orderBy, where, addDoc, serverTimestamp, doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Listing, UserProfile, Transaction } from '../types';
import ListingCard from '../components/ListingCard';
import toast from 'react-hot-toast';

interface MarketplaceProps {
  onNavigate: (page: string) => void;
  user: any;
  profile: UserProfile | null;
  onJoinRoom?: (id: string) => void;
}

export default function Marketplace({ onNavigate, user, profile, onJoinRoom }: MarketplaceProps) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [selectedSeller, setSelectedSeller] = useState<UserProfile | null>(null);
  const [showSpecModal, setShowSpecModal] = useState(false);
  const [showSellerModal, setShowSellerModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Negotiation pricing state
  const [showNegoModal, setShowNegoModal] = useState(false);
  const [negoPriceAmount, setNegoPriceAmount] = useState('');

  useEffect(() => {
    fetchListings();
  }, []);

  const fetchListings = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'listings'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Listing));
      setListings(data);
    } catch (e) {
      console.error(e);
      toast.error('Gagal memuat barang');
    } finally {
      setLoading(false);
    }
  };

  const handleViewSeller = async (sellerId: string) => {
    try {
      const docRef = doc(db, 'users', sellerId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setSelectedSeller(docSnap.data() as UserProfile);
        setShowSellerModal(true);
      }
    } catch (e) {
      toast.error('Gagal memuat profil seller');
    }
  };

  const handleBuy = async (listing: Listing) => {
    if (!user) {
      toast.error('Silakan login terlebih dahulu');
      onNavigate('login');
      return;
    }

    if (profile?.verificationStatus !== 'verified' || !profile?.isLocationVerified) {
      toast.error('Verifikasi Identitas & Lokasi Wajib!', {
        duration: 4000,
        icon: '🔒'
      });
      return;
    }

    if (user.uid === listing.sellerId) {
      toast.error('Anda tidak bisa membeli produk sendiri');
      return;
    }

    try {
      // Create Transaction Room
      const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const transactionData = {
        buyerId: user.uid,
        sellerId: listing.sellerId,
        listingId: listing.id,
        price: listing.basePrice,
        fee: listing.adminFee,
        amount: listing.totalPrice,
        roomCode,
        status: 'WAITING',
        paymentStatus: 'unpaid',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, 'transactions'), transactionData);
      toast.success('Ruang transaksi berhasil dibuat!');
      if (onJoinRoom) {
        onJoinRoom(docRef.id);
      } else {
        onNavigate('dashboard');
      }
    } catch (e) {
      console.error(e);
      toast.error('Gagal membuat transaksi');
    }
  };

  const handleNegoSubmit = async () => {
    if (!selectedListing) return;
    const bidValue = parseInt(negoPriceAmount.replace(/\D/g, ''));
    if (!bidValue || isNaN(bidValue)) {
      toast.error('Masukkan nominal tawar yang valid!');
      return;
    }
    if (bidValue >= selectedListing.basePrice) {
      toast.error('Harga tawar harus lebih rendah dari harga awal listing!');
      return;
    }
    if (bidValue < 10000) {
      toast.error('Minimal tawar harga adalah Rp 10.000!');
      return;
    }

    try {
      // Check duplicate
      const duplicateQuery = query(
        collection(db, 'negotiations'),
        where('listingId', '==', selectedListing.id),
        where('buyerId', '==', user.uid),
        where('status', '==', 'PENDING')
      );
      const dupSnap = await getDocs(duplicateQuery);
      if (!dupSnap.empty) {
        toast.error('Anda sudah memiliki penawaran pending untuk produk ini.');
        return;
      }

      await addDoc(collection(db, 'negotiations'), {
        listingId: selectedListing.id,
        listingTitle: selectedListing.title,
        buyerId: user.uid,
        buyerName: profile?.name || 'Anonim',
        sellerId: selectedListing.sellerId,
        offeredPrice: bidValue,
        status: 'PENDING',
        createdAt: serverTimestamp()
      });

      toast.success('Harga penawaran dikirim! Status dapat dipantau di Menu Nego.');
      setShowNegoModal(false);
      setShowSpecModal(false);
      setNegoPriceAmount('');
    } catch (e) {
      console.error(e);
      toast.error('Gagal mengajukan penawaran tawar harga');
    }
  };

  const filteredListings = listings.filter(l => 
    l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    l.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6 mb-12 text-center md:text-left">
        <h1 className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight">Marketplace</h1>
        <div className="flex bg-white rounded-2xl shadow-soft border border-gray-100 p-2 w-full md:w-96">
          <input 
            type="text" 
            placeholder="Cari akun..." 
            className="flex-1 px-4 py-2 outline-none text-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button className="bg-orange-500 text-white p-2 rounded-xl">
            <Search className="w-5 h-5" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
          {[1,2,3,4,5,6,7,8].map(i => (
            <div key={i} className="bg-white rounded-3xl h-80 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
          {filteredListings.map(listing => (
            <ListingCard 
              key={listing.id} 
              listing={listing} 
              onView={(listing) => {
                setSelectedListing(listing);
                setShowSpecModal(true);
              }}
              onViewSeller={handleViewSeller}
            />
          ))}
        </div>
      )}

      {/* Listing Spec Modal */}
      <AnimatePresence>
        {showSpecModal && selectedListing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowSpecModal(false)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-4xl max-h-[90vh] rounded-[40px] shadow-2xl overflow-hidden flex flex-col md:flex-row"
            >
              {/* Left: Photos */}
              <div className="md:w-1/2 bg-gray-900 overflow-y-auto no-scrollbar p-2 grid grid-cols-1 gap-2">
                {selectedListing.photos.concat(selectedListing.fullSpecPhotos || []).map((img, idx) => (
                  <img key={idx} src={img} alt="Spec" className="w-full rounded-2xl" />
                ))}
              </div>

              {/* Right: Info */}
              <div className="md:w-1/2 p-8 overflow-y-auto">
                <button 
                  onClick={() => setShowSpecModal(false)}
                  className="absolute top-6 right-6 p-2 head-gray-100 rounded-full hover:bg-gray-100"
                >
                  <X className="w-6 h-6 text-gray-400" />
                </button>

                <div className="mb-8">
                  <div className="bg-orange-50 text-orange-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest inline-block mb-3">
                    Premium Listing
                  </div>
                  <h2 className="text-3xl font-black text-gray-900 mb-4">{selectedListing.title}</h2>
                  <div className="bg-gray-50 p-4 rounded-2xl mb-6">
                    <p className="text-gray-600 whitespace-pre-wrap text-sm leading-relaxed">{selectedListing.description}</p>
                  </div>
                </div>

                <div className="space-y-6 mb-10">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 font-bold text-sm uppercase">Harga Dasar</span>
                    <span className="font-bold text-gray-900">Rp {selectedListing.basePrice.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 font-bold text-sm uppercase flex items-center gap-1">
                      Biaya Rekber <Info className="w-3 h-3" />
                    </span>
                    <span className="font-bold text-orange-600">+ Rp {selectedListing.adminFee.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                    <span className="text-gray-900 font-black text-lg uppercase tracking-tight">Total Pembayaran</span>
                    <span className="text-3xl font-black text-orange-500">Rp {selectedListing.totalPrice.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                <button 
                  onClick={() => handleBuy(selectedListing)}
                  className="w-full btn-primary !rounded-3xl py-5"
                >
                  <ShieldCheck className="w-6 h-6" />
                  Beli via Rekber Escrow
                </button>

                {user?.uid !== selectedListing.sellerId && (
                  <button 
                    onClick={() => {
                      if (!user) {
                        toast.error('Silakan login terlebih dahulu');
                        onNavigate('login');
                        return;
                      }
                      setShowNegoModal(true);
                    }}
                    className="w-full mt-3 border-2 border-orange-500 text-orange-500 font-black py-4 rounded-3xl text-sm flex items-center justify-center gap-2 hover:bg-orange-50/50 transition-all uppercase tracking-widest"
                  >
                    <Tag className="w-4 h-4" />
                    Tawar Harga / Nego
                  </button>
                )}

                <p className="text-center text-[10px] text-gray-400 mt-4 font-bold uppercase tracking-widest">
                  Transaksi aman & terarah dengan PBG Rekber
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Seller Profile Modal */}
      <AnimatePresence>
        {showNegoModal && selectedListing && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] w-full max-w-md p-10 shadow-2xl relative"
            >
              <button 
                onClick={() => setShowNegoModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-6 h-6 text-gray-400" />
              </button>

              <Tag className="w-12 h-12 text-orange-500 mb-4" />
              <h3 className="text-2xl font-black text-gray-950 tracking-tight leading-none mb-2">Ajukan Negosiasi</h3>
              <p className="text-gray-400 text-xs mb-6">Kirimkan harga tawar Anda untuk <span className="font-extrabold text-gray-600">"{selectedListing.title}"</span>.</p>

              <div className="bg-gray-50 p-4 rounded-2xl mb-6">
                <div className="flex justify-between text-xs text-gray-400 font-bold uppercase">
                  <span>Harga Jual Lapak:</span>
                  <span>Rp {selectedListing.basePrice.toLocaleString('id-ID')}</span>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div>
                  <label className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-2">Nilai Tawaran Anda (Rp)</label>
                  <input 
                    type="text" 
                    placeholder="Contoh: 120.000"
                    className="w-full bg-gray-150 border border-transparent rounded-2xl px-5 py-4 font-black text-gray-950 text-lg outline-none focus:bg-white focus:ring-2 focus:ring-orange-500 transition-colors"
                    value={negoPriceAmount}
                    onChange={(e) => {
                      const digs = e.target.value.replace(/\D/g, '');
                      if (digs) {
                        setNegoPriceAmount(parseInt(digs).toLocaleString('id-ID'));
                      } else {
                        setNegoPriceAmount('');
                      }
                    }}
                  />
                  <span className="text-[9px] font-bold text-gray-400 mt-1 uppercase block tracking-wider leading-none">Nominal harus di bawah harga dasar seller</span>
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={handleNegoSubmit}
                  className="flex-1 bg-orange-500 text-white font-black py-4 rounded-2xl text-xs uppercase tracking-widest hover:bg-orange-600 transition-all shadow-lg shadow-orange-100 animate-pulse"
                >
                  Kirim Nego
                </button>
                <button 
                  onClick={() => setShowNegoModal(false)}
                  className="px-6 bg-gray-100 text-gray-400 font-bold rounded-2xl text-xs uppercase hover:bg-gray-200 transition-all"
                >
                  Batal
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Seller Profile Modal */}
      <AnimatePresence>
        {showSellerModal && selectedSeller && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowSellerModal(false)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-[40px] p-10 text-center"
            >
              <button 
                onClick={() => setShowSellerModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-6 h-6 text-gray-400" />
              </button>

              <div className="mb-6 relative inline-block">
                <img 
                  src={selectedSeller.profilePic || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + selectedSeller.uid} 
                  alt="Profile" 
                  className="w-24 h-24 rounded-full mx-auto object-cover border-4 border-orange-50"
                />
                {selectedSeller.verificationStatus === 'verified' && (
                  <div className="absolute -bottom-2 -right-2 bg-blue-500 text-white p-1 rounded-full border-4 border-white">
                    <CheckCircle className="w-4 h-4" />
                  </div>
                )}
              </div>

              <h3 className="text-2xl font-black text-gray-900 mb-1">{selectedSeller.name}</h3>
              <p className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-8">
                ID: {selectedSeller.uid.substring(0, 8).toUpperCase()}
              </p>

              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="bg-gray-50 p-4 rounded-3xl">
                  <ShieldCheck className={`w-6 h-6 mx-auto mb-2 ${selectedSeller.verificationStatus === 'verified' ? 'text-blue-500' : 'text-gray-300'}`} />
                  <span className="text-[10px] uppercase font-bold text-gray-500">Verifikasi ID</span>
                </div>
                <div className="bg-gray-50 p-4 rounded-3xl">
                  <CheckCircle className={`w-6 h-6 mx-auto mb-2 ${selectedSeller.isPhoneVerified ? 'text-green-500' : 'text-gray-300'}`} />
                  <span className="text-[10px] uppercase font-bold text-gray-500">WhatsApp Valid</span>
                </div>
              </div>

              <div className="space-y-3 text-left">
                <div className="flex items-center gap-3 bg-blue-50/50 p-4 rounded-2xl border border-blue-100">
                  <Info className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <p className="text-xs text-blue-700 font-medium">
                    Seller ini sudah dikonfirmasi memiliki nomor WhatsApp dan DANA yang valid sesuai identitas asli.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
