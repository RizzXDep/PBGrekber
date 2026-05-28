import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, UserCheck, MessageSquare } from 'lucide-react';
import { Listing } from '../types';

interface ListingCardProps {
  listing: Listing;
  onView: (listing: Listing) => void;
  onViewSeller: (sellerId: string) => void;
}

export default function ListingCard({ listing, onView, onViewSeller }: ListingCardProps) {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="bg-white rounded-3xl overflow-hidden shadow-soft border border-gray-100 group"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <img 
          src={listing.photos[0] || 'https://placehold.co/600x400?text=No+Image'} 
          alt={listing.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
        <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold text-orange-600 shadow-sm">
          {listing.status === 'available' ? 'Tersedia' : 'Terjual'}
        </div>
      </div>
      
      <div className="p-5">
        <div className="flex items-center gap-2 mb-2">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onViewSeller(listing.sellerId);
            }}
            className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold text-gray-400 hover:text-orange-500 transition-colors"
          >
            <UserCheck className="w-3 h-3" />
            <span>Lihat Seller</span>
          </button>
        </div>

        <h3 className="text-lg font-bold text-gray-900 mb-1 line-clamp-1">{listing.title}</h3>
        <p className="text-gray-500 text-sm mb-4 line-clamp-2 h-10">{listing.description}</p>
        
        <div className="flex items-center justify-between border-t border-gray-50 pt-4">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold block mb-0.5">Harga Rekber</span>
            <span className="text-xl font-black text-gray-900">Rp {listing.totalPrice.toLocaleString('id-ID')}</span>
          </div>
          
          <button 
            onClick={() => onView(listing)}
            className="bg-gray-900 text-white p-3 rounded-2xl hover:bg-orange-500 transition-all shadow-lg hover:shadow-orange-200"
          >
            <ShieldCheck className="w-5 h-5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
