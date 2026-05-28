import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Users, ShieldCheck, CreditCard, Search, 
  Check, X, Eye, FileText, LayoutDashboard,
  Filter, AlertTriangle, ArrowLeft, Trash2, MapPin, Phone
} from 'lucide-react';
import { 
  collection, query, getDocs, doc, updateDoc, 
  where, orderBy, limit, deleteDoc, getDoc,
  addDoc, serverTimestamp
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';
import { UserProfile, Transaction } from '../types';
import toast from 'react-hot-toast';

interface AdminDashboardProps {
  onJoinRoom?: (id: string) => void;
  onBack?: () => void;
}

export default function AdminDashboard({ onJoinRoom, onBack }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'transactions' | 'reports' | 'changes'>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    let currentPath = '';
    try {
      if (activeTab === 'users') {
        currentPath = 'users';
        const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
        const snapshot = await getDocs(q);
        setUsers(snapshot.docs.map(doc => doc.data() as UserProfile));
      } else if (activeTab === 'transactions') {
        currentPath = 'transactions';
        const q = query(collection(db, 'transactions'), orderBy('createdAt', 'desc'));
        const snapshot = await getDocs(q);
        setTransactions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
      } else if (activeTab === 'reports') {
        currentPath = 'reports';
        const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
        const snapshot = await getDocs(q);
        setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } else if (activeTab === 'changes') {
        currentPath = 'users';
        const q = query(collection(db, 'users'), where('changeRequest.status', '==', 'PENDING'));
        const snapshot = await getDocs(q);
        setUsers(snapshot.docs.map(doc => doc.data() as UserProfile));
      }
    } catch (e: any) {
      console.error(e);
      if (e.message && e.message.includes('permission')) {
        handleFirestoreError(e, OperationType.LIST, currentPath);
      }
      toast.error('Gagal memuat data admin');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyUser = async (uid: string, status: 'verified' | 'unverified') => {
    try {
      await updateDoc(doc(db, 'users', uid), {
        verificationStatus: status
      });
      toast.success(status === 'verified' ? 'Pengguna diverifikasi' : 'ID ditolak');
      fetchData();
    } catch (e) {
      toast.error('Gagal memperbarui status');
    }
  };

  const handleActionChangeRequest = async (uid: string, status: 'APPROVED' | 'REJECTED', newData?: any) => {
    try {
      const updates: any = {
        'changeRequest.status': status
      };
      if (status === 'APPROVED' && newData) {
        updates.paymentInfo = newData;
      }
      await updateDoc(doc(db, 'users', uid), updates);
      toast.success(status === 'APPROVED' ? 'Perubahan disetujui' : 'Perubahan ditolak');
      fetchData();
    } catch (e) {
      toast.error('Gagal memproses permohonan');
    }
  };

  const handleApprovePayment = async (txId: string, amount: number) => {
    const toastId = toast.loading('Sedang memverifikasi pembayaran...');
    try {
      await updateDoc(doc(db, 'transactions', txId), {
        status: 'ACTIVE',
        paymentStatus: 'settlement',
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'transactions', txId, 'messages'), {
        senderId: 'system',
        text: `🟢 [VERIFIKASI MANUAL ADMIN] Pembayaran manual dari Pembeli sebesar Rp ${amount.toLocaleString('id-ID')} telah diverifikasi dan disetujui oleh Administrator. Room sekarang telah AKTIF.`,
        createdAt: serverTimestamp(),
      });

      toast.success('Persetujuan pembayaran berhasil! Status transaksi diupdate.', { id: toastId });
      fetchData();
    } catch (e) {
      console.error(e);
      toast.error('Gagal menyetujui pembayaran manual', { id: toastId });
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.uid.includes(searchQuery)
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="flex items-center gap-4 mb-8">
        <button 
          onClick={onBack}
          className="bg-white p-4 rounded-2xl shadow-soft border border-gray-100 text-gray-400 hover:text-orange-500 transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-black text-gray-900">Admin Panel</h1>
          <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest mt-1">Sistem Kontrol Escrow PBG Rekber</p>
        </div>
      </div>
      
      <div className="flex flex-col md:flex-row gap-10">
        {/* Sidebar */}
      <div className="w-full md:w-64 space-y-2">
        <button 
          onClick={() => setActiveTab('users')}
          className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl font-bold text-sm transition-all ${activeTab === 'users' ? 'bg-orange-500 text-white shadow-lg shadow-orange-100' : 'text-gray-400 hover:bg-white hover:text-gray-900'}`}
        >
          <Users className="w-5 h-5" /> Pengguna
        </button>
        <button 
          onClick={() => setActiveTab('transactions')}
          className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl font-bold text-sm transition-all ${activeTab === 'transactions' ? 'bg-orange-500 text-white shadow-lg shadow-orange-100' : 'text-gray-400 hover:bg-white hover:text-gray-900'}`}
        >
          <CreditCard className="w-5 h-5" /> Transaksi
        </button>
        <button 
          onClick={() => setActiveTab('reports')}
          className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl font-bold text-sm transition-all ${activeTab === 'reports' ? 'bg-orange-500 text-white shadow-lg shadow-orange-100' : 'text-gray-400 hover:bg-white hover:text-gray-900'}`}
        >
          <AlertTriangle className="w-5 h-5" /> Laporan
        </button>
        <button 
          onClick={() => setActiveTab('changes')}
          className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl font-bold text-sm transition-all ${activeTab === 'changes' ? 'bg-orange-500 text-white shadow-lg shadow-orange-100' : 'text-gray-400 hover:bg-white hover:text-gray-900'}`}
        >
          <LayoutDashboard className="w-5 h-5" /> Request Data
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 space-y-8">
        <div className="flex items-center justify-between gap-6">
          <div className="flex items-center bg-white rounded-2xl shadow-soft border border-gray-100 p-2 w-full md:w-96">
            <Search className="text-gray-400 w-5 h-5 ml-4" />
            <input 
              type="text" 
              placeholder="Cari (Nama / Email / UID)..." 
              className="flex-1 px-4 py-2 outline-none text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button onClick={fetchData} className="bg-white p-4 rounded-2xl shadow-soft border border-gray-100 text-gray-400 hover:text-orange-500">
            <Filter className="w-5 h-5" />
          </button>
        </div>

        {activeTab === 'users' && (
          <div className="bg-white rounded-[40px] shadow-soft border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[600px] md:min-w-0">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-nowrap">Pengguna</th>
                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-nowrap">Verifikasi</th>
                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right text-nowrap">Aksi</th>
                  </tr>
                </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-4">
                        <img src={u.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.uid}`} className="w-10 h-10 rounded-xl" />
                        <div>
                          <p className="font-bold text-gray-900">{u.name}</p>
                          <p className="text-[10px] text-gray-400 font-medium">{u.email}</p>
                          <div className="flex gap-2 mt-1">
                            {u.phone && <span className="text-[9px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-500 font-bold uppercase">WA: {u.phone}</span>}
                            {u.paymentInfo?.number && <span className="text-[9px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-500 font-bold uppercase">{u.paymentInfo.type}: {u.paymentInfo.number}</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex flex-col gap-1">
                        <span className={`text-[9px] w-fit px-2 py-0.5 rounded-full font-black uppercase tracking-wider ${
                          u.verificationStatus === 'verified' ? 'bg-green-50 text-green-600' :
                          u.verificationStatus === 'pending' ? 'bg-yellow-50 text-yellow-600' :
                          'bg-gray-50 text-gray-400'
                        }`}>
                          ID: {u.verificationStatus}
                        </span>
                        {u.isLocationVerified && (
                          <span className="text-[9px] w-fit px-2 py-0.5 rounded-full font-black uppercase tracking-wider bg-blue-50 text-blue-600">
                             LOKASI AKTIF
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-8 py-6 text-right">
                      <button 
                        onClick={() => setSelectedUser(u)}
                        className="bg-gray-900 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-500 transition-all"
                      >
                        LIHAT DETAIL
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="bg-white rounded-[40px] shadow-soft border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[700px] md:min-w-0">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-nowrap">ID / Status</th>
                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-nowrap">Harga</th>
                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-nowrap">Buyer / Seller</th>
                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right text-nowrap">Aksi</th>
                  </tr>
                </thead>
              <tbody className="divide-y divide-gray-50">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-8 py-6">
                      <p className="font-bold text-gray-900">#{tx.id.substring(0, 8)}</p>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider ${
                          tx.status === 'ACTIVE' ? 'bg-blue-50 text-blue-600' :
                          tx.status === 'COMPLETED' ? 'bg-green-50 text-green-600' :
                          'bg-gray-100 text-gray-400'
                        }`}>
                          {tx.status}
                        </span>
                        {tx.paymentStatus === 'waiting_verification' && (
                          <span className="text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider bg-amber-100 text-amber-800 animate-pulse">
                            MENUNGGU VERIFIKASI
                          </span>
                        )}
                      </div>
                      {tx.senderName && (
                        <p className="text-[9px] text-gray-500 mt-1">Pengirim: <span className="font-bold text-gray-800">{tx.senderName}</span></p>
                      )}
                    </td>
                    <td className="px-8 py-6 font-bold text-gray-900">
                      Rp {(tx.price + (tx.fee || 0)).toLocaleString('id-ID')}
                    </td>
                    <td className="px-8 py-6">
                      <div className="text-[10px] space-y-1">
                        <p><span className="text-gray-400">B:</span> <span className="font-bold">{tx.buyerId?.substring(0, 8)}</span></p>
                        <p><span className="text-gray-400">S:</span> <span className="font-bold">{tx.sellerId?.substring(0, 8)}</span></p>
                      </div>
                    </td>
                    <td className="px-8 py-6 text-right space-x-2">
                      {tx.paymentStatus === 'waiting_verification' && (
                        <button 
                           onClick={() => handleApprovePayment(tx.id, tx.price + (tx.fee || 0))}
                           className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                        >
                           SETUJUI BAYAR
                        </button>
                      )}
                      <button 
                         onClick={() => onJoinRoom?.(tx.id)}
                         className="bg-gray-900 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-500 transition-all"
                      >
                        PANTAU ROOM
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {activeTab === 'reports' && (
          <div className="grid grid-cols-1 gap-6">
            {reports.map((report) => (
              <div key={report.id} className="bg-white p-8 rounded-[40px] shadow-soft border border-red-50 flex flex-col md:flex-row gap-8 items-start">
                <div className="bg-red-50 text-red-500 p-4 rounded-3xl">
                   <AlertTriangle className="w-8 h-8" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="bg-red-100 text-red-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">{report.reason}</span>
                    <span className="text-[10px] text-gray-400 font-bold">DILAPORKAN OLEH UID: {report.reporterId}</span>
                  </div>
                  <h3 className="text-xl font-black text-gray-900 mb-4">Laporan Transaksi #{report.transactionId?.substring(0,8)}</h3>
                  <div className="bg-gray-50 p-6 rounded-3xl mb-6 space-y-4">
                    <p className="text-sm text-gray-600 leading-relaxed italic">{report.evidence}</p>
                    {report.photo && (
                      <div className="pt-2 border-t border-gray-200">
                        <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Foto Bukti:</p>
                        <div className="inline-block relative overflow-hidden rounded-2xl max-w-sm border border-gray-200 bg-white">
                          <img 
                            src={report.photo} 
                            alt="Bukti Laporan" 
                            className="max-h-72 object-contain" 
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-4">
                    <button 
                      onClick={() => onJoinRoom?.(report.transactionId)}
                      className="bg-gray-900 text-white px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-orange-500 transition-all"
                    >
                      Buka Room Transaksi
                    </button>
                    <button 
                      onClick={async () => {
                        await deleteDoc(doc(db, 'reports', report.id));
                        toast.success('Laporan Diabaikan');
                        fetchData();
                      }}
                      className="inline-flex items-center gap-2 text-gray-400 text-[10px] font-black uppercase tracking-widest hover:text-gray-900 transition-colors"
                    >
                      <X className="w-4 h-4" /> Abaikan Laporan
                    </button>
                    <button 
                      onClick={async () => {
                        if (confirm('Hapus laporan ini secara permanen?')) {
                          await deleteDoc(doc(db, 'reports', report.id));
                          toast.success('Laporan Dihapus Permanen');
                          fetchData();
                        }
                      }}
                      className="inline-flex items-center gap-2 text-red-400 text-[10px] font-black uppercase tracking-widest hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" /> Hapus Laporan
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {reports.length === 0 && (
              <div className="bg-white p-20 rounded-[40px] border border-gray-100 text-center">
                 <p className="text-gray-400 font-bold italic">Tidak ada laporan masuk.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'changes' && (
          <div className="grid grid-cols-1 gap-6">
            {users.map((u) => (
              <div key={u.uid} className="bg-white p-8 rounded-[40px] shadow-soft border border-gray-100 flex flex-col md:flex-row gap-8 items-start">
                <div className="bg-blue-50 text-blue-500 p-4 rounded-3xl">
                   <CreditCard className="w-8 h-8" />
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-black text-gray-900 mb-2">Request Ubah Data: {u.name}</h3>
                  <div className="flex items-center gap-4 mb-6">
                     <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100 flex-1">
                        <p className="text-[10px] text-gray-400 font-black uppercase mb-1">Data Lama</p>
                        <p className="text-xs font-bold text-gray-400">{u.paymentInfo?.type}: {u.paymentInfo?.number}</p>
                     </div>
                     <span className="text-orange-500 font-bold">→</span>
                     <div className="p-3 bg-orange-50 rounded-2xl border border-orange-100 flex-1">
                        <p className="text-[10px] text-orange-400 font-black uppercase mb-1">Data Baru</p>
                        <p className="text-xs font-bold text-orange-900">{u.changeRequest?.newData.type}: {u.changeRequest?.newData.number}</p>
                        <p className="text-[10px] font-bold text-orange-500">an. {u.changeRequest?.newData.name}</p>
                     </div>
                  </div>
                  <div className="bg-gray-900 p-6 rounded-3xl mb-6">
                    <p className="text-[10px] text-gray-500 font-black uppercase mb-1">Alasan Perubahan</p>
                    <p className="text-sm text-white leading-relaxed italic">"{u.changeRequest?.reason}"</p>
                  </div>
                  <div className="flex gap-4">
                    <button 
                      onClick={() => handleActionChangeRequest(u.uid, 'APPROVED', u.changeRequest?.newData)}
                      className="bg-orange-500 text-white px-8 py-3 rounded-2xl text-xs font-black uppercase tracking-widest"
                    >
                      Setujui Perubahan
                    </button>
                    <button 
                      onClick={() => handleActionChangeRequest(u.uid, 'REJECTED')}
                      className="text-red-500 font-black text-[10px] uppercase tracking-widest hover:bg-red-50 px-6 py-3 rounded-2xl transition-all"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {users.length === 0 && (
              <div className="bg-white p-20 rounded-[40px] border border-gray-100 text-center">
                 <p className="text-gray-400 font-bold italic">Tidak ada antrian request data.</p>
              </div>
            )}
          </div>
        )}

        {/* User Identity Modal */}
        {selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setSelectedUser(null)} />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative bg-white w-full max-w-4xl rounded-[40px] overflow-hidden shadow-2xl"
            >
              <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-900 text-white">
                <div className="flex items-center gap-4">
                  <img src={selectedUser.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedUser.uid}`} className="w-12 h-12 rounded-2xl bg-white/10 p-1" />
                  <div>
                    <h3 className="text-xl font-black">{selectedUser.name}</h3>
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">Detail Lengkap Profil Pengguna</p>
                  </div>
                </div>
                <button onClick={() => setSelectedUser(null)} className="text-gray-400 hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8 max-h-[70vh] overflow-y-auto">
                {/* Left: Photos/Identity */}
                <div className="space-y-6">
                  {selectedUser.idFile ? (
                    <div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Dokumen Identitas</p>
                      <img src={selectedUser.idFile} className="w-full rounded-3xl shadow-lg border border-gray-100" />
                    </div>
                  ) : (
                    <div className="bg-gray-50 p-10 rounded-3xl border-2 border-dashed border-gray-100 flex flex-col items-center justify-center text-center">
                      <FileText className="w-12 h-12 text-gray-200 mb-4" />
                      <p className="text-gray-400 font-bold italic">Tidak ada foto identitas.</p>
                    </div>
                  )}

                  {selectedUser.location && (
                    <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100">
                      <div className="flex items-center gap-3 text-blue-600 mb-2">
                        <MapPin className="w-5 h-5" />
                        <p className="text-sm font-black uppercase tracking-widest">Lokasi Terdaftar</p>
                      </div>
                      <p className="text-xs font-bold text-blue-900 mb-1">Lat: {selectedUser.location.latitude}</p>
                      <p className="text-xs font-bold text-blue-900">Long: {selectedUser.location.longitude}</p>
                      <button 
                        onClick={() => window.open(`https://www.google.com/maps?q=${selectedUser.location?.latitude},${selectedUser.location?.longitude}`, '_blank')}
                        className="mt-4 w-full bg-blue-500 text-white py-2 rounded-xl text-[10px] font-black uppercase tracking-widest"
                      >
                        Buka di Google Maps
                      </button>
                    </div>
                  )}
                </div>

                {/* Right: Data */}
                <div className="space-y-6">
                   <div className="grid grid-cols-1 gap-4">
                      <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Informasi Kontak</p>
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                             <div className="p-2 bg-white rounded-lg"><Phone className="w-3.5 h-3.5 text-orange-500" /></div>
                             <div>
                               <p className="text-[10px] text-gray-400 uppercase font-black">Nomor WhatsApp</p>
                               <p className="text-sm font-bold">{selectedUser.phone || 'Belum diatur'}</p>
                             </div>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Data Escrow / Pembayaran</p>
                        {selectedUser.paymentInfo ? (
                          <div className="space-y-3">
                            <div>
                               <p className="text-[10px] text-gray-400 uppercase font-black">Metode</p>
                               <p className="text-sm font-bold">{selectedUser.paymentInfo.type}</p>
                            </div>
                            <div>
                               <p className="text-[10px] text-gray-400 uppercase font-black">Nomor Akun / Dana</p>
                               <p className="text-sm font-bold">{selectedUser.paymentInfo.number}</p>
                            </div>
                            <div>
                               <p className="text-[10px] text-gray-400 uppercase font-black">Atas Nama</p>
                               <p className="text-sm font-bold">{selectedUser.paymentInfo.name}</p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs font-bold text-gray-400 italic">Data pembayaran belum diatur.</p>
                        )}
                      </div>

                      <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Status Keamanan</p>
                        <div className="flex flex-wrap gap-2 mt-3">
                           <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${selectedUser.verificationStatus === 'verified' ? 'bg-green-100 text-green-600' : 'bg-gray-200 text-gray-500'}`}>IDENTITAS {selectedUser.verificationStatus}</span>
                           <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${selectedUser.isPhoneVerified ? 'bg-blue-100 text-blue-600' : 'bg-gray-200 text-gray-500'}`}>WA {selectedUser.isPhoneVerified ? 'VERIF' : 'UNVERIF'}</span>
                           <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${selectedUser.isLocationVerified ? 'bg-blue-100 text-blue-600' : 'bg-gray-200 text-gray-500'}`}>LOKASI {selectedUser.isLocationVerified ? 'AKTIF' : 'NONAKTIF'}</span>
                        </div>
                      </div>
                   </div>

                   <div className="flex gap-3">
                    {selectedUser.verificationStatus === 'pending' && (
                      <>
                        <button 
                          onClick={() => handleVerifyUser(selectedUser.uid, 'unverified')}
                          className="flex-1 bg-red-50 text-red-600 font-black text-[10px] uppercase tracking-widest px-6 py-4 rounded-2xl border border-red-100"
                        >
                          Tolak ID
                        </button>
                        <button 
                          onClick={() => handleVerifyUser(selectedUser.uid, 'verified')}
                          className="flex-1 btn-primary !py-4"
                        >
                          Terima & Verif
                        </button>
                      </>
                    )}
                   </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  </div>
);
}
