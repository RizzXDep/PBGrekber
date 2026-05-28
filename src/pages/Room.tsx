import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, User, Lock, CheckCircle, ShieldCheck, 
  CreditCard, AlertCircle, MessageSquare, ArrowLeft,
  ChevronUp, Key, Info, Ban, Flag, X, RefreshCw, Image as ImageIcon
} from 'lucide-react';
import { 
  doc, onSnapshot, updateDoc, collection, addDoc, 
  serverTimestamp, orderBy, query, getDoc, getDocs, deleteDoc 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';
import { Transaction, Message, UserProfile, Listing } from '../types';
import { encrypt, decrypt } from '../lib/crypto';
import toast from 'react-hot-toast';
import axios from 'axios';
import { format } from 'date-fns';
import { useNotifications } from '../hooks/useNotifications';

interface RoomProps {
  transactionId: string;
  user: any;
  profile: UserProfile | null;
  onBack: () => void;
}

export default function Room({ transactionId, user, profile, onBack }: RoomProps) {
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [listing, setListing] = useState<Listing | null>(null);
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [buyerProfile, setBuyerProfile] = useState<UserProfile | null>(null);
  const [sellerProfile, setSellerProfile] = useState<UserProfile | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [showCredForm, setShowCredForm] = useState(false);
  const [showControlsMobile, setShowControlsMobile] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { showNotification } = useNotifications();
  const isBuyer = user?.uid === transaction?.buyerId;
  const isSeller = user?.uid === transaction?.sellerId;
  const lastMessageCount = useRef(0);
  useEffect(() => {
    if (!transactionId) {
      setLoading(false);
      return;
    }

    // Transaction Listener
    const unsubTx = onSnapshot(doc(db, 'transactions', transactionId), async (docSnap) => {
      if (docSnap.exists()) {
        const txData = { id: docSnap.id, ...docSnap.data() } as Transaction;
        setTransaction(txData);

        // Buyer Presence Notification
        if (user?.uid === txData.buyerId && !txData.buyerJoined) {
          try {
            await updateDoc(doc(db, 'transactions', transactionId), { 
              buyerJoined: true,
              updatedAt: serverTimestamp() 
            });
            await addDoc(collection(db, 'transactions', transactionId, 'messages'), {
              senderId: 'system',
              text: '🔵 BUYER telah memasuki room.',
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `transactions/${transactionId}`);
          }
        }

        // Fetch Partner
        const partnerId = user.uid === txData.buyerId ? txData.sellerId : txData.buyerId;
        if (!partner || partner.uid !== partnerId) {
          try {
            const pDoc = await getDoc(doc(db, 'users', partnerId));
            if (pDoc.exists()) setPartner(pDoc.data() as UserProfile);
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `users/${partnerId}`);
          }
        }

        // Fetch Both Profiles for Admin
        if (profile?.isAdmin) {
          try {
            if (!buyerProfile || buyerProfile.uid !== txData.buyerId) {
              const bDoc = await getDoc(doc(db, 'users', txData.buyerId));
              if (bDoc.exists()) setBuyerProfile(bDoc.data() as UserProfile);
            }
            if (!sellerProfile || sellerProfile.uid !== txData.sellerId) {
              const sDoc = await getDoc(doc(db, 'users', txData.sellerId));
              if (sDoc.exists()) setSellerProfile(sDoc.data() as UserProfile);
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `users for admin`);
          }
        }

        // Notification for Payment Success (To Seller)
        const isTxSeller = user.uid === txData.sellerId;
        if (isTxSeller && txData.status === 'ACTIVE' && transaction?.status === 'WAITING') {
          showNotification('Pembayaran Masuk!', `Buyer telah membayar. Silakan kirim detail akun sekarang.`);
        }

        // Notification for Payment Release
        if (isTxSeller && txData.status === 'COMPLETED' && transaction?.status !== 'COMPLETED') {
          showNotification('Dana Dilepaskan!', `Dana Rp ${txData.amount?.toLocaleString()} telah masuk ke saldo sistem Anda.`);
        }
      }
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `transactions/${transactionId}`);
    });

    // Messages Listener
    const q = query(
      collection(db, 'transactions', transactionId, 'messages'),
      orderBy('createdAt', 'asc')
    );
    const unsubMsg = onSnapshot(q, (snapshot) => {
      const newMessages = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Message));
      
      // Notification for last message if it's from partner or important system message
      if (newMessages.length > lastMessageCount.current && lastMessageCount.current > 0) {
        const lastMsg = newMessages[newMessages.length - 1];
        if (lastMsg.senderId !== user.uid) {
           const title = lastMsg.senderId === 'system' ? '🔔 Notifikasi Sistem' : `💬 Pesan dari ${partner?.name || 'Partner'}`;
           showNotification(title, lastMsg.text);
        }
      }

      lastMessageCount.current = newMessages.length;
      setMessages(newMessages);
      setTimeout(() => scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight), 100);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `transactions/${transactionId}/messages`);
    });

    return () => {
      unsubTx();
      unsubMsg();
    };
  }, [transactionId, user.uid]);

  // Listing Listener (Real-time)
  useEffect(() => {
    if (!transaction?.listingId) return;
    
    const unsubListing = onSnapshot(doc(db, 'listings', transaction.listingId), (lDoc) => {
      if (lDoc.exists()) {
        setListing({ id: lDoc.id, ...lDoc.data() } as Listing);
      }
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, `listings/${transaction.listingId}`);
    });

    return () => unsubListing();
  }, [transaction?.listingId]);

  const [senderName, setSenderName] = useState('');
  const [paymentProof, setPaymentProof] = useState<string>('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran foto maksimal 2MB!');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPaymentProof(reader.result);
        toast.success('Bukti transfer terpilih!');
      }
    };
    reader.onerror = () => {
      toast.error('Gagal membaca file foto');
    };
    reader.readAsDataURL(file);
  };

  // Duitku Payment request
  const handleDuitkuPayment = async () => {
    if (!transaction || !listing || paymentLoading) return;
    setPaymentLoading(true);
    const toastId = toast.loading('Menginisialisasi pembayaran Duitku...');

    try {
      const orderId = `${transaction.id}-${Math.floor(Date.now() / 1000)}`;

      // Update local transaction midtransOrderId (reused to track Duitku order id)
      await updateDoc(doc(db, 'transactions', transactionId), {
        midtransOrderId: orderId
      });

      const response = await axios.post('/api/payment/create', {
        orderId: orderId,
        amount: transaction.price + transaction.fee,
        customerDetails: {
          first_name: profile?.name || user?.displayName || "Pembeli",
          email: profile?.email || user?.email || "customer@example.com",
          phone: profile?.phone || "081234567890",
        },
        itemDetails: [{
          id: listing.id,
          price: transaction.price + transaction.fee,
          quantity: 1,
          name: listing.title || "PBG Rekber Transaction",
        }]
      });

      if (response.data && response.data.paymentUrl) {
        toast.success('Halaman pembayaran dibuat! Mengalihkan...', { id: toastId });
        // Redirect to Duitku payment page
        setTimeout(() => {
          window.location.href = response.data.paymentUrl;
        }, 1200);
      } else {
        toast.error('Gagal memuat alamat Duitku', { id: toastId });
        setPaymentLoading(false);
      }
    } catch (e: any) {
      console.error(e);
      const errorMsg = e.response?.data?.error || 'Gagal membuat tagihan Duitku';
      toast.error(errorMsg, { id: toastId });
      setPaymentLoading(false);
    }
  };

  // Instant simulation payment
  const handleSimulatedInstantPayment = async () => {
    if (!transaction) return;
    setPaymentLoading(true);
    const toastId = toast.loading('Memproses pembayaran instan...');
    try {
      await updateDoc(doc(db, 'transactions', transactionId), {
        status: 'ACTIVE',
        paymentStatus: 'settlement',
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'transactions', transactionId, 'messages'), {
        senderId: 'system',
        text: `🟢 [PEMBAYARAN DITERIMA] Pembeli telah membayar senilai Rp ${(transaction.price + transaction.fee).toLocaleString('id-ID')} melalui pembayaran instan (simulasi). Dana kini aman di PBG Rekber. Penjual silakan kirim detail akun.`,
        createdAt: serverTimestamp(),
      });

      toast.success('Pembayaran Terverifikasi! Room Aktif sekarang.', { id: toastId });
    } catch (e) {
      console.error(e);
      toast.error('Gagal memverifikasi pembayaran instan', { id: toastId });
    } finally {
      setPaymentLoading(false);
    }
  };

  // Submit manual transfer details
  const handleSubmitManualPayment = async () => {
    if (!transaction) return;
    if (!senderName.trim()) {
      toast.error('Masukkan nama pengirim atau rekening bank/e-wallet Anda!');
      return;
    }
    if (!paymentProof) {
      toast.error('Harap unggah / masukkan foto bukti transfer!');
      return;
    }

    setPaymentLoading(true);
    const toastId = toast.loading('Mengirimkan bukti pembayaran...');
    try {
      await updateDoc(doc(db, 'transactions', transactionId), {
        paymentStatus: 'waiting_verification',
        senderName: senderName,
        paymentProof: paymentProof,
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'transactions', transactionId, 'messages'), {
        senderId: 'system',
        text: `🟡 [BUKTI TRANSFER DIKIRIM] Pembeli telah mengirim bukti transfer atas nama: ${senderName}. Menunggu verifikasi tim Admin PBG Rekber.`,
        createdAt: serverTimestamp(),
      });

      toast.success('Bukti transfer telah dikirim! Menunggu verifikasi tim Admin.', { id: toastId });
    } catch (e) {
      console.error(e);
      toast.error('Gagal mengirimkan bukti transfer', { id: toastId });
    } finally {
      setPaymentLoading(false);
    }
  };

  // Admin / Sandbox bypass to approve manual payment instantly
  const handleApproveManualPayment = async () => {
    if (!transaction) return;
    setPaymentLoading(true);
    const toastId = toast.loading('Menyetujui transfer pembeli (Bypass Admin)...');
    try {
      await updateDoc(doc(db, 'transactions', transactionId), {
        status: 'ACTIVE',
        paymentStatus: 'settlement',
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'transactions', transactionId, 'messages'), {
        senderId: 'system',
        text: `🟢 [VERIFIKASI MANUAL SUKSES] Pembayaran manual dari Pembeli sebesar Rp ${(transaction.price + transaction.fee).toLocaleString('id-ID')} telah dikonfirmasi dan disetujui oleh Admin. Room sekarang AKTIF.`,
        createdAt: serverTimestamp(),
      });

      toast.success('Pembayaran Manual Disetujui! Room kini Aktif.', { id: toastId });
    } catch (e) {
      console.error(e);
      toast.error('Gagal menyetujui transfer', { id: toastId });
    } finally {
      setPaymentLoading(false);
    }
  };

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newMessage.trim()) return;

    try {
      await addDoc(collection(db, 'transactions', transactionId, 'messages'), {
        senderId: user.uid,
        text: newMessage, // In full production we should encrypt this server-side or here
        createdAt: serverTimestamp(),
      });
      setNewMessage('');
    } catch (e) {
      toast.error('Gagal mengirim pesan');
    }
  };

  const handleSendCredentials = async () => {
    if (!credentials.email || !credentials.password) {
      toast.error('Isi email dan password akun');
      return;
    }
    const encrypted = encrypt(JSON.stringify(credentials));
    try {
      await updateDoc(doc(db, 'transactions', transactionId), {
        encryptedCredentials: encrypted,
        status: 'DELIVERED',
        updatedAt: serverTimestamp(),
      });
      setShowCredForm(false);
      
      // Auto message
      await addDoc(collection(db, 'transactions', transactionId, 'messages'), {
        senderId: 'system',
        text: '🔴 SELLER telah mengirimkan detail akun. Pembeli silakan periksa dan amankan akun.',
        createdAt: serverTimestamp(),
      });
      
      toast.success('Detail akun berhasil dikirim');
    } catch (e) {
      toast.error('Gagal mengirim akun');
    }
  };

  const handleConfirmReceived = async () => {
    try {
      await updateDoc(doc(db, 'transactions', transactionId), {
        status: 'RECEIVED',
        updatedAt: serverTimestamp(),
      });
      toast.success('Konfirmasi berhasil. Pastikan akun sudah aman!');
    } catch (e) {
      toast.error('Gagal konfirmasi');
    }
  };

  const handleFinish = async () => {
    if (!window.confirm('Apakah Anda sudah benar-benar mengamankan akun? Sesi ini akan ditutup dan dana akan diteruskan ke seller.')) return;
    
    try {
      await updateDoc(doc(db, 'transactions', transactionId), {
        status: 'COMPLETED',
        updatedAt: serverTimestamp(),
      });
      
      // Update listing status
      if (transaction) {
        await updateDoc(doc(db, 'listings', transaction.listingId), {
          status: 'sold'
        });
      }

      toast.success('Transaksi Selesai! Terima kasih telah menggunakan PBG Rekber.');
    } catch (e) {
      toast.error('Gagal menyelesaikan transaksi');
    }
  };

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportPhoto, setReportPhoto] = useState<string>('');
  const [reportData, setReportData] = useState({ reason: '', evidence: '' });

  const handleReport = async () => {
    if (!reportData.reason || !reportData.evidence) {
      toast.error('Isi alasan dan deskripsikan bukti!');
      return;
    }
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: user.uid,
        targetUserId: isBuyer ? transaction?.sellerId : transaction?.buyerId,
        transactionId,
        reason: reportData.reason,
        evidence: reportData.evidence,
        photo: reportPhoto || '',
        createdAt: serverTimestamp(),
      });
      setShowReportModal(false);
      setReportData({ reason: '', evidence: '' });
      setReportPhoto('');
      toast.success('Laporan terkirim ke Admin. Kami akan meninjau secepatnya.');
    } catch (e) {
      toast.error('Gagal mengirim laporan');
    }
  };

  const handleCancelRoom = async () => {
    if (!isBuyer && !profile?.isAdmin) {
      toast.error('Gagal: Hanya Pembeli (Buyer) atau Admin yang bisa membatalkan/menghapus room ini.');
      return;
    }

    if (transaction?.status !== 'WAITING' && !profile?.isAdmin) {
      toast.error('Gagal: Transaksi yang sudah berjalan tidak bisa dibatalkan sembarangan.');
      return;
    }
    
    if (!window.confirm('Batalkan transaksi ini? Riwayat akan dihapus secara permanen.')) return;
    
    setLoading(true);
    try {
      // 1. Delete Messages Sub-collection
      const msgsSnap = await getDocs(collection(db, 'transactions', transactionId, 'messages'));
      const deletePromises = msgsSnap.docs.map(d => deleteDoc(d.ref));
      await Promise.all(deletePromises);

      // 2. Delete Parent Transaction
      await deleteDoc(doc(db, 'transactions', transactionId));
      
      toast.success('Transaksi dihapus');
      onBack();
    } catch (e) {
      console.error(e);
      toast.error('Gagal menghapus transaksi');
    } finally {
      setLoading(false);
    }
  };


  // Access check
  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-20 gap-4">
        <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-400 font-bold animate-pulse">Menghubungkan ke Ruang Escrow...</p>
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="p-20 text-center flex flex-col items-center gap-4">
        <AlertCircle className="w-16 h-16 text-red-500" />
        <h2 className="text-2xl font-black">Room Tidak Ditemukan</h2>
        <p className="text-gray-500">Berhasil membuat transaksi, namun ada keterlambatan sinkronisasi data. Silakan kembali ke Dashboard dan buka manual.</p>
        <button onClick={onBack} className="bg-gray-900 text-white px-8 py-4 rounded-3xl font-black">Kembali ke Dashboard</button>
      </div>
    );
  }

  if (user.uid !== transaction.buyerId && user.uid !== transaction.sellerId && !profile?.isAdmin) {
    return <div className="p-20 text-center flex flex-col items-center gap-4">
      <AlertCircle className="w-16 h-16 text-red-500" />
      <h2 className="text-2xl font-black">Akses Ditolak</h2>
      <p className="text-gray-500">Hanya Buyer dan Seller yang bisa mengakses room ini.</p>
      <button onClick={onBack} className="btn-primary">Kembali ke Dashboard</button>
    </div>;
  }

  return (
    <div className="max-w-6xl mx-auto h-[90vh] md:h-[80vh] flex flex-col md:flex-row gap-4 md:gap-6 p-4 md:p-6 overflow-hidden">
      {/* Mobile Header (Hidden on Desktop) */}
      <div className="md:hidden bg-white p-4 rounded-2xl shadow-soft border border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-gray-400">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <img src={partner?.profilePic || 'https://api.dicebear.com/7.x/avataaars/svg?seed='+partner?.uid} className="w-8 h-8 rounded-full" />
            <span className="font-bold text-sm truncate max-w-[100px]">{partner?.name || '...'}</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-[10px] font-black text-orange-500 uppercase tracking-widest">{transaction.status}</span>
          <button 
            onClick={() => setShowControlsMobile(!showControlsMobile)}
            className="bg-gray-100 p-1 rounded-lg text-gray-500"
            title="Lihat Detail Escrow"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Left: Chat Area */}
      <div className="flex-1 bg-white md:rounded-[40px] rounded-3xl shadow-soft border border-gray-100 flex flex-col overflow-hidden h-full min-h-0">
        {/* Chat Header (Hidden on Mobile) */}
        <div className="p-6 bg-gray-900 border-b border-gray-800 hidden md:flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="text-gray-400 hover:text-white">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-white font-bold tracking-tight">Ruang Transaksi #{transaction.roomCode}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <div className={`w-2 h-2 rounded-full ${transaction.status === 'COMPLETED' ? 'bg-gray-500' : 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]'}`} />
                <span className="text-[10px] text-gray-400 font-black uppercase tracking-wider">{transaction.status}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
             <div className="text-right hidden sm:block">
               <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Partner</p>
               <p className="text-white text-xs font-semibold">{partner?.name || '...'}</p>
             </div>
             <img src={partner?.profilePic || 'https://api.dicebear.com/7.x/avataaars/svg?seed='+partner?.uid} className="w-10 h-10 rounded-full border-2 border-gray-800" />
          </div>
        </div>

        {/* Chat Body */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50/50">
          {messages.map((msg) => {
            const isMe = msg.senderId === user.uid;
            const isSystem = msg.senderId === 'system';
            
            if (isSystem) {
              return (
                <div key={msg.id} className="flex justify-center my-4">
                  <div className="bg-orange-50 border border-orange-100 px-6 py-2 rounded-full text-[10px] font-bold text-orange-600 uppercase tracking-widest">
                    {msg.text}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-3xl p-4 shadow-sm ${isMe ? 'bg-orange-500 text-white rounded-tr-none text-right' : 'bg-white text-gray-900 rounded-tl-none text-left border border-gray-100'}`}>
                  <p className="text-sm font-medium">{msg.text}</p>
                  <span className={`text-[9px] mt-1 block opacity-60 font-bold ${isMe ? 'text-white' : 'text-gray-400'}`}>
                    {msg.createdAt?.toDate ? format(msg.createdAt.toDate(), 'HH:mm') : '...'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Chat Input */}
        <div className="p-4 bg-white border-t border-gray-100">
          {transaction.status !== 'COMPLETED' ? (
            <form onSubmit={sendMessage} className="flex gap-2">
              <input 
                type="text" 
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Tulis pesan ke partner..." 
                className="flex-1 bg-gray-50 rounded-2xl px-6 py-3 outline-none focus:ring-2 focus:ring-orange-500 transition-all text-sm"
              />
              <button type="submit" className="bg-orange-500 text-white p-3 rounded-2xl hover:bg-orange-600 shadow-lg shadow-orange-100">
                <Send className="w-5 h-5" />
              </button>
            </form>
          ) : (
            <div className="text-center py-2 text-gray-400 text-xs font-bold uppercase tracking-widest bg-gray-50 rounded-xl">
              Transaksi Telah Selesai
            </div>
          )}
        </div>
      </div>

      {/* Right: Escrow Controls */}
      <div className={`${showControlsMobile ? 'flex' : 'hidden md:flex'} fixed md:relative bottom-0 left-0 right-0 top-0 md:top-auto z-[100] md:z-0 bg-white md:bg-transparent md:w-80 flex-col gap-6 p-6 md:p-0 overflow-y-auto`}>
        {/* Mobile Close Button */}
        <button 
          onClick={() => setShowControlsMobile(false)}
          className="md:hidden absolute top-6 right-6 p-2 bg-gray-100 rounded-full"
        >
          <X className="w-6 h-6" />
        </button>
        {/* Listing Info */}
        <div className="bg-white p-4 md:p-6 rounded-[32px] shadow-soft border border-gray-100">
          <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4">Item Transaksi</h3>
          <div className="flex gap-4 items-center">
            <img src={listing?.photos[0]} className="w-16 h-16 rounded-2xl object-cover" />
            <div>
              <h4 className="font-bold text-gray-900 leading-tight">{listing?.title}</h4>
              <p className="text-orange-500 font-black text-sm">Rp {transaction.price.toLocaleString('id-ID')}</p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="bg-white p-4 md:p-6 rounded-[32px] shadow-soft border border-gray-100 flex-1">
          <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-6">Escrow Control</h3>
          
          <div className="space-y-4">
            {/* Admin Supervision */}
            {profile?.isAdmin && (
              <div className="mb-6 space-y-4">
                <div className="bg-gray-900 p-6 rounded-3xl border border-orange-500/30">
                  <h4 className="text-[10px] font-black text-orange-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <ShieldCheck className="w-3 h-3" /> Admin Supervision
                  </h4>
                  
                  <div className="space-y-4">
                    {/* Buyer Details */}
                    <div>
                      <p className="text-[9px] text-gray-500 font-bold uppercase mb-2">Buyer Detail</p>
                      <div className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl">
                         <img src={buyerProfile?.profilePic} className="w-8 h-8 rounded-lg" />
                         <div>
                            <p className="text-xs font-bold text-white">{buyerProfile?.name}</p>
                            <p className="text-[9px] text-gray-400">WA: {buyerProfile?.phone || 'N/A'}</p>
                            {buyerProfile?.location && <p className="text-[8px] text-orange-500 font-bold">LOKASI TERVERIFIKASI</p>}
                         </div>
                      </div>
                    </div>

                    {/* Seller Details */}
                    <div>
                      <p className="text-[9px] text-gray-500 font-bold uppercase mb-2">Seller Detail</p>
                      <div className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl">
                         <img src={sellerProfile?.profilePic} className="w-8 h-8 rounded-lg" />
                         <div>
                            <p className="text-xs font-bold text-white">{sellerProfile?.name}</p>
                            <p className="text-[9px] text-gray-400">WA: {sellerProfile?.phone || 'N/A'}</p>
                            <p className="text-[9px] text-gray-400">{sellerProfile?.paymentInfo?.type}: {sellerProfile?.paymentInfo?.number}</p>
                         </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Payment (Buyer) */}
            {isBuyer && transaction.status === 'WAITING' && (
              <div className="space-y-6">
                {transaction.paymentStatus === 'waiting_verification' ? (
                  <div className="bg-amber-50 p-6 rounded-3xl border border-amber-200 space-y-4">
                    <div className="flex items-center gap-3 text-amber-800">
                      <AlertCircle className="w-5 h-5 flex-shrink-0 text-amber-600" />
                      <div>
                        <h4 className="font-black text-xs uppercase tracking-wider">Menunggu Verifikasi Admin</h4>
                        <p className="text-[10px] text-amber-700 font-medium">Bukti transfer Anda telah dikirim ke sistem PBG Rekber.</p>
                      </div>
                    </div>
                    
                    <div className="bg-white/60 p-4 rounded-xl text-xs space-y-1.5 text-gray-700">
                      <p><strong>Nama Pengirim:</strong> {transaction.senderName}</p>
                      {transaction.paymentProof && (
                        <div>
                          <p className="mb-1"><strong>Bukti Transfer:</strong></p>
                          <img src={transaction.paymentProof} alt="Bukti Transfer" className="max-h-48 rounded-lg border border-gray-200 object-contain bg-gray-50" />
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-amber-200">
                      <p className="text-[9px] text-amber-600 font-bold mb-2">💡 TOMBOL SIMULASI (SANDBOX):</p>
                      <button
                        onClick={handleApproveManualPayment}
                        disabled={paymentLoading}
                        className="w-full bg-amber-600 text-white font-black py-3 rounded-xl text-[10px] uppercase tracking-widest hover:bg-amber-700 transition-all flex items-center justify-center gap-2"
                      >
                        <CheckCircle className="w-4 h-4" /> Verifikasi Instan Oleh Admin
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Ringkasan Biaya */}
                    <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100">
                      <p className="text-[10px] text-gray-400 font-extrabold uppercase tracking-widest mb-3">RINCIAN PEMBAYARAN</p>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between text-gray-600">
                           <span>Harga Listing:</span>
                           <span className="font-bold text-gray-900">Rp {transaction.price.toLocaleString('id-ID')}</span>
                        </div>
                        <div className="flex justify-between text-gray-600">
                           <span>Biaya Layanan Rekber:</span>
                           <span className="font-bold text-gray-900">Rp {transaction.fee.toLocaleString('id-ID')}</span>
                        </div>
                        <div className="pt-2 border-t border-gray-200 flex justify-between text-sm">
                           <span className="font-extrabold text-orange-600 uppercase tracking-wide">TOTAL TRANSFER:</span>
                           <span className="font-black text-gray-950 text-base">Rp {(transaction.price + transaction.fee).toLocaleString('id-ID')}</span>
                        </div>
                      </div>
                    </div>

                    {/* Duitku Automatic Payment Gateway (Single Unified Payment Option) */}
                    <div className="bg-gradient-to-br from-indigo-50 to-orange-50/40 p-6 rounded-3xl border border-orange-100 space-y-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="bg-orange-500 text-white font-black text-[9px] px-2 py-0.5 rounded-md uppercase tracking-wider">Otomatis / Real-Time</span>
                          <p className="text-[10px] font-black text-gray-900 uppercase tracking-widest leading-none mt-0.5">DUITKU GATEWAY</p>
                        </div>
                        <span className="text-[9px] font-bold text-orange-600 bg-white px-2.5 py-0.5 rounded-full border border-orange-100">Sandbox Mode</span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed font-medium">
                        Selesaikan pembayaran secara aman via <strong>Virtual Account (VA Bank Transfer), QRIS (GoPay/ShopeePay), dan E-Wallet (DANA/OVO/LinkAja)</strong>. Setelah pembayaran sukses, sistem akan langsung dan otomatis mengaktifkan transaksi ini secara real-time.
                      </p>
                      <button
                        onClick={handleDuitkuPayment}
                        disabled={paymentLoading}
                        className="w-full bg-orange-500 text-white hover:bg-orange-600 font-extrabold py-4 rounded-2xl text-xs uppercase tracking-widest transition-all shadow-lg shadow-orange-100 flex items-center justify-center gap-2.5 cursor-pointer hover:-translate-y-0.5"
                      >
                        <CreditCard className="w-4 h-4" /> Bayar Sekarang (Duitku SDK)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Seller Action: Send Account */}
            {isSeller && transaction.status === 'ACTIVE' && (
              <button onClick={() => setShowCredForm(true)} className="w-full btn-primary !rounded-2xl">
                <Key className="w-5 h-5" /> Kirim Akun
              </button>
            )}

            {/* Seller Waiting for Payment */}
            {isSeller && transaction.status === 'WAITING' && (
              <div className="p-5 bg-orange-50 rounded-3xl border border-orange-100 space-y-4">
                {transaction.paymentStatus === 'waiting_verification' ? (
                  <div className="space-y-3">
                    <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest mb-1 text-center">Menunggu Verifikasi Admin</p>
                    <p className="text-[10px] text-amber-600 leading-normal font-semibold text-center">
                      Buyer atas nama <span className="font-black text-gray-950">"{transaction.senderName || 'Anonim'}"</span> telah mengunggah bukti transfer. Dana sedang diproses verifikasi oleh tim Admin PBG Rekber.
                    </p>
                    {transaction.paymentProof && (
                      <div className="flex justify-center">
                        <img src={transaction.paymentProof} alt="Bukti Transfer" className="max-h-32 rounded-lg border border-gray-200" />
                      </div>
                    )}
                    <div className="pt-2 border-t border-amber-100">
                      <p className="text-[8px] text-amber-500 font-black mb-1 block uppercase text-center">💡 SIMULASI BYPASS ADU VERIFIKASI (SANDBOX):</p>
                      <button
                        onClick={handleApproveManualPayment}
                        className="w-full bg-amber-600 text-white font-black py-2.5 rounded-xl text-[9px] uppercase tracking-wider hover:bg-amber-700 transition"
                      >
                        Bypass Setujui Pembayaran Manual
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center">
                    <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-1">Menunggu Buyer</p>
                    <p className="text-[9px] text-orange-400 leading-tight">Seller jangan mengirim akun sebelum status berubah menjadi "LUNAS / ACTIVE".</p>
                  </div>
                )}
              </div>
            )}

            {/* Buyer Action: Confirm Received */}
            {isBuyer && transaction.status === 'DELIVERED' && (
              <button onClick={handleConfirmReceived} className="w-full btn-primary !rounded-2xl">
                <CheckCircle className="w-5 h-5" /> Akun Diterima
              </button>
            )}

            {/* Buyer Action: Final Finish */}
            {isBuyer && transaction.status === 'RECEIVED' && (
              <button onClick={handleFinish} className="w-full bg-green-500 text-white font-bold py-4 rounded-2xl hover:bg-green-600 transition-all flex items-center justify-center gap-2">
                <ShieldCheck className="w-5 h-5" /> SELESAI
              </button>
            )}

            {/* Status View: Delivered Account (Buyer) */}
            {isBuyer && (transaction.status === 'DELIVERED' || transaction.status === 'RECEIVED' || transaction.status === 'COMPLETED') && transaction.encryptedCredentials && (
              <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
                <h5 className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-3 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Akun Terkirim
                </h5>
                {(() => {
                  try {
                    if (!transaction.encryptedCredentials) return null;
                    const creds = JSON.parse(decrypt(transaction.encryptedCredentials));
                    return (
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-blue-400 font-bold">Email:</span>
                          <code className="bg-white px-2 py-1 rounded text-blue-900 border border-blue-200">{creds.email}</code>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-blue-400 font-bold">Pass:</span>
                          <code className="bg-white px-2 py-1 rounded text-blue-900 border border-blue-200">{creds.password}</code>
                        </div>
                      </div>
                    );
                  } catch (e) {
                    console.error('Decryption error:', e);
                    return <p className="text-red-500 text-[10px] font-bold">Gagal membaca detail akun (Error Dekripsi).</p>;
                  }
                })()}
                <div className="mt-4 p-3 bg-white/50 rounded-xl flex items-start gap-2">
                  <AlertCircle className="w-3 h-3 text-red-400 flex-shrink-0 mt-0.5" />
                  <p className="text-[9px] text-red-500 leading-tight font-medium italic">
                    Segera ubah email pemulihan, password, dan aktifkan 2FA sebelum klik SELESAI.
                  </p>
                </div>
              </div>
            )}

            {/* Placeholder Info */}
            <div className="pt-6 border-t border-gray-50 flex items-start gap-3">
              <Info className="w-4 h-4 text-gray-300 flex-shrink-0 mt-1" />
              <p className="text-[10px] text-gray-400 leading-relaxed italic">
                {transaction.status === 'WAITING' ? 'Menunggu pembeli melakukan transfer dana ke sistem Rekber.' : 
                 transaction.status === 'ACTIVE' ? 'Dana sudah di sistem. Seller silakan kirim detail akun.' :
                 transaction.status === 'DELIVERED' ? 'Akun telah terkirim. Pembeli silakan periksa kelengkapan akun.' :
                 transaction.status === 'RECEIVED' ? 'Pembeli mengkonfirmasi akun diterima. Menunggu keputusan akhir (SELESAI).' :
                 'Transaksi telah selesai.'}
              </p>
            </div>
          </div>
        </div>

        {/* Cancellation & Report */}
        <div className="flex flex-col gap-3">
          {(isBuyer || profile?.isAdmin) && (
            <button 
              onClick={handleCancelRoom}
              className="text-red-400 text-[10px] font-bold uppercase tracking-widest hover:text-red-600 transition-colors flex items-center justify-center gap-2 py-2"
            >
              <Ban className="w-3 h-3" /> {transaction.status === 'COMPLETED' ? 'Hapus Room Permanen' : 'Batalkan & Hapus Room'}
            </button>
          )}
          <button 
            onClick={() => setShowReportModal(true)}
            className="text-gray-400 text-[10px] font-bold uppercase tracking-widest hover:text-red-600 transition-colors flex items-center justify-center gap-2 py-2"
          >
            <Flag className="w-3 h-3" /> {transaction.status === 'COMPLETED' ? 'Ajukan Sengketa (Report)' : 'Laporkan Partner'}
          </button>
        </div>
      </div>

      {/* REPORT MODAL */}
      <AnimatePresence>
        {showReportModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative bg-white w-full max-w-md rounded-[40px] p-10 shadow-2xl"
            >
              <h3 className="text-2xl font-black text-gray-900 mb-2">Laporkan Transaksi</h3>
              <p className="text-gray-400 text-xs mb-8">Berikan alasan jelas dan bukti foto agar admin bisa memproses pengembalian dana atau sanksi.</p>
              
              <div className="space-y-4 mb-8">
                <select 
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-orange-500"
                  value={reportData.reason}
                  onChange={(e) => setReportData({...reportData, reason: e.target.value})}
                >
                  <option value="">Pilih Alasan...</option>
                  <option value="scam">Penipuan / Spek Berbeda</option>
                  <option value="invalid">Email/Pass Tidak Bisa Login</option>
                  <option value="abusive">Perilaku Tidak Sopan</option>
                  <option value="other">Alasan Lainnya</option>
                </select>
                <textarea 
                  placeholder="Detail penjelasan bukti..."
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-orange-500 min-h-24 text-sm"
                  value={reportData.evidence}
                  onChange={(e) => setReportData({...reportData, evidence: e.target.value})}
                />
                
                {/* Visual Photo Upload for Report */}
                <div>
                  <label className="text-[10px] text-gray-450 font-black uppercase tracking-wider block mb-2">Unggah Foto Bukti (Screenshots, dsb)</label>
                  {reportPhoto ? (
                    <div className="relative rounded-2xl overflow-hidden border border-gray-100 max-h-40 bg-gray-50 flex items-center justify-center p-2 group">
                      <img src={reportPhoto} alt="Bukti" className="h-full max-h-36 object-contain" />
                      <button 
                        type="button" 
                        onClick={() => setReportPhoto('')}
                        className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full hover:bg-red-600 transition-colors shadow-lg"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-gray-150 rounded-2xl cursor-pointer hover:border-orange-500 hover:bg-orange-50/10 transition-all">
                      <div className="flex flex-col items-center justify-center pt-4 pb-4 text-center px-4">
                        <ImageIcon className="w-6 h-6 text-gray-300 mb-1" />
                        <p className="text-xs text-gray-500 font-bold">Pilih Foto Bukti...</p>
                        <p className="text-[9px] text-gray-400 mt-1 uppercase tracking-widest font-black">PNG/JPG Max 1 unit</p>
                      </div>
                      <input 
                        type="file" 
                        className="hidden" 
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            const file = e.target.files[0];
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setReportPhoto(reader.result as string);
                            };
                            reader.readAsDataURL(file);
                          }
                        }} 
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="flex gap-4">
                <button onClick={handleReport} className="flex-1 bg-red-500 text-white font-bold py-4 rounded-2xl hover:bg-red-600 transition-colors">KIRIM LAPORAN</button>
                <button onClick={() => { setShowReportModal(false); setReportPhoto(''); }} className="px-6 bg-gray-100 text-gray-400 font-bold rounded-2xl hover:bg-gray-200 transition-colors">BATAL</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CREDENTIALS FORM POPUP (Seller Only) */}
      <AnimatePresence>
        {showCredForm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative bg-white w-full max-w-sm rounded-[40px] p-10 text-center shadow-2xl"
            >
              <h3 className="text-2xl font-black text-gray-900 mb-6">Detail Akun</h3>
              <div className="space-y-4 mb-8">
                <input 
                  type="text" 
                  placeholder="Email / Username Akun"
                  value={credentials.email}
                  onChange={(e) => setCredentials({...credentials, email: e.target.value})}
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-orange-500"
                />
                <input 
                  type="password" 
                  placeholder="Kata Sandi / Password"
                  value={credentials.password}
                  onChange={(e) => setCredentials({...credentials, password: e.target.value})}
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div className="flex gap-4">
                <button onClick={handleSendCredentials} className="flex-1 btn-primary py-4 rounded-2xl font-black">
                  KIRIM
                </button>
                <button onClick={() => setShowCredForm(false)} className="px-6 bg-gray-100 text-gray-400 font-bold rounded-2xl">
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
