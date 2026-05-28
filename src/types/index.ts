export type VerificationStatus = 'unverified' | 'pending' | 'verified';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  danaNumber?: string;
  profilePic?: string;
  idFile?: string;
  verificationStatus: VerificationStatus;
  isPhoneVerified: boolean;
  isDanaVerified: boolean;
  isAdmin?: boolean;
  paymentInfo?: {
    type: 'DANA' | 'BANK';
    number: string;
    name: string;
  };
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
    timestamp: any;
  };
  isLocationVerified?: boolean;
  changeRequest?: {
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reason: string;
    requestedAt: any;
    newData: {
      type: 'DANA' | 'BANK';
      number: string;
      name: string;
    };
  };
  createdAt: any;
}

export interface Listing {
  id: string;
  sellerId: string;
  sellerProfile?: Partial<UserProfile>;
  title: string;
  description: string;
  basePrice: number;
  totalPrice: number;
  adminFee: number;
  photos: string[];
  fullSpecPhotos: string[];
  status: 'available' | 'sold';
  createdAt: any;
}

export type TransactionStatus = 'WAITING' | 'ACTIVE' | 'DELIVERED' | 'RECEIVED' | 'COMPLETED' | 'CANCELLED';

export interface Transaction {
  id: string;
  buyerId: string;
  sellerId: string;
  listingId: string;
  price: number;
  fee: number;
  amount: number; // For listing summary
  roomCode: string;
  status: TransactionStatus;
  paymentToken?: string;
  encryptedCredentials?: string;
  paymentStatus?: string;
  midtransOrderId?: string;
  buyerJoined?: boolean;
  senderName?: string;
  paymentProof?: string;
  createdAt: any;
  updatedAt: any;
}

export interface Message {
  id: string;
  transactionId: string;
  senderId: string;
  text: string;
  createdAt: any;
}
