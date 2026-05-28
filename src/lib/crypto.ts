import CryptoJS from 'crypto-js';

// @ts-ignore
const SECRET_KEY = import.meta.env.VITE_ENCRYPTION_KEY || 'pbg-rekber-development-key';

// @ts-ignore
if (!import.meta.env.VITE_ENCRYPTION_KEY) {
  console.warn('WARNING: VITE_ENCRYPTION_KEY is not defined. Using development fallback key.');
}

export const encrypt = (text: string) => {
  if (!SECRET_KEY) throw new Error('Encryption key missing');
  return CryptoJS.AES.encrypt(text, SECRET_KEY).toString();
};

export const decrypt = (ciphertext: string) => {
  if (!SECRET_KEY) throw new Error('Encryption key missing');
  const bytes = CryptoJS.AES.decrypt(ciphertext, SECRET_KEY);
  return bytes.toString(CryptoJS.enc.Utf8);
};
