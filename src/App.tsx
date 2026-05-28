/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from './lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { UserProfile } from './types';

// Components
import Navbar from './components/Navbar';

// Pages (to be created)
import Home from './pages/Home';
import ProfilePage from './pages/Profile';
import Marketplace from './pages/Marketplace';
import Room from './pages/Room';
import Login from './pages/Login';
import Register from './pages/Register';
import CreateListing from './pages/CreateListing';
import AdminDashboard from './pages/Admin';
import Negotiations from './pages/Negotiations';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [currentPage, setCurrentPage] = useState('home');
  const [loading, setLoading] = useState(true);
  const [roomData, setRoomData] = useState<any>(null);

  // Check if we are returning from a Midtrans redirect page
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('order_id');
    
    if (orderId) {
      // Split the orderId to get Firestore Doc ID
      const parts = orderId.split('-');
      const txId = parts.length > 1 ? parts.slice(0, -1).join('-') : orderId;

      console.log("Detected returning Midtrans payment for transaction:", txId);
      
      // Route the user directly into the corresponding transaction room
      setRoomData({ transactionId: txId });
      setCurrentPage('room');

      // Clear the address bar query parameters to avoid loops/unwanted state on refresh
      try {
        const newUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, newUrl);
      } catch (e) {
        console.error("Failed to clean up query parameters:", e);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as UserProfile;
          const isAdmin = user.email === 'rekberh1@gmail.com' || (user.email && user.email.endsWith('@pbgrekber.com'));
          
          if (isAdmin && !data.isAdmin) {
             // Force admin status for these emails
             await setDoc(docRef, { ...data, isAdmin: true }, { merge: true });
             setProfile({ ...data, isAdmin: true });
          } else {
             setProfile(data);
          }
        } else {
          // New user profile creation
          const isAdmin = user.email === 'rekberh1@gmail.com' || (user.email && user.email.endsWith('@pbgrekber.com'));
          const newProfile: UserProfile = {
            uid: user.uid,
            name: user.displayName || 'User',
            email: user.email || '',
            verificationStatus: 'unverified',
            isPhoneVerified: false,
            isDanaVerified: false,
            isAdmin,
            createdAt: new Date().toISOString(),
          };
          await setDoc(docRef, newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const navigateToRoom = (transactionId: string) => {
    setRoomData({ transactionId });
    setCurrentPage('room');
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <Home onNavigate={setCurrentPage} user={user} profile={profile} onJoinRoom={navigateToRoom} />;
      case 'marketplace':
        return <Marketplace onNavigate={setCurrentPage} user={user} profile={profile} onJoinRoom={navigateToRoom} />;
      case 'profile':
        return <ProfilePage user={user} profile={profile} setProfile={setProfile} onBack={() => setCurrentPage('dashboard')} />;
      case 'room':
        return <Room transactionId={roomData?.transactionId} user={user} profile={profile} onBack={() => setCurrentPage('dashboard')} />;
      case 'dashboard':
        return <Home onNavigate={setCurrentPage} user={user} profile={profile} isDashboard={true} onJoinRoom={navigateToRoom} />;
      case 'login':
        return <Login onNavigate={setCurrentPage} />;
      case 'register':
        return <Register onNavigate={setCurrentPage} />;
      case 'create-listing':
        return <CreateListing user={user} profile={profile} onNavigate={setCurrentPage} />;
      case 'negotiations':
        return <Negotiations user={user} profile={profile} onNavigate={setCurrentPage} onJoinRoom={navigateToRoom} />;
      case 'admin':
        return profile?.isAdmin ? <AdminDashboard onJoinRoom={navigateToRoom} onBack={() => setCurrentPage('dashboard')} /> : <Home onNavigate={setCurrentPage} user={user} profile={profile} onJoinRoom={navigateToRoom} />;
      default:
        return <Home onNavigate={setCurrentPage} user={user} profile={profile} />;
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-gray-50 text-orange-500">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-t-transparent border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col overflow-x-hidden">
      <Toaster position="top-center" />
      <Navbar user={user} profile={profile} onNavigate={setCurrentPage} />
      <main>
        {renderPage()}
      </main>
      
      {/* Footer (Common) */}
      <footer className="bg-white border-t border-gray-100 py-12 px-6 mt-20">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="col-span-2">
            <h2 className="text-2xl font-black text-gray-900 mb-4">PBG <span className="text-orange-500">Rekber</span></h2>
            <p className="text-gray-500 max-w-sm leading-relaxed">
              Platform escrow digital terpercaya di Indonesia. Transaksi akun gaming dan layanan digital jadi lebih aman, cepat, dan transparan.
            </p>
          </div>
          <div>
            <h4 className="font-bold text-gray-900 mb-4">Layanan</h4>
            <ul className="space-y-2 text-gray-500 text-sm">
              <li><button onClick={() => setCurrentPage('marketplace')}>Marketplace</button></li>
              <li><button onClick={() => setCurrentPage('home')}>Cara Kerja</button></li>
              <li><button onClick={() => setCurrentPage('home')}>Biaya Admin</button></li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-gray-900 mb-4">Bantuan</h4>
            <ul className="space-y-2 text-gray-500 text-sm">
              <li>Kontak WhatsApp</li>
              <li>Syarat & Ketentuan</li>
              <li>Kebijakan Privasi</li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto border-t border-gray-50 mt-12 pt-8 text-center text-gray-400 text-xs font-medium">
          © 2024 PBG Rekber Team. All Rights Reserved.
        </div>
      </footer>
    </div>
  );
}

