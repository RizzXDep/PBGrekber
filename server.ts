import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import axios from "axios";
import crypto from "crypto";
import dotenv from "dotenv";
import admin from "firebase-admin";

dotenv.config();

// Initialize Firebase Admin
if (!admin.apps.length) {
  try {
    const serviceAccountPath = path.join(process.cwd(), 'serviceAccount.json');
    if (fs.existsSync(serviceAccountPath)) {
      const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      console.log("Firebase Admin initialized from serviceAccount.json");
    } else {
      // Fallback to Env variable or Application Default
      const serviceAccountEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
      if (serviceAccountEnv) {
        try {
          const decoded = JSON.parse(serviceAccountEnv);
          admin.initializeApp({
            credential: admin.credential.cert(decoded)
          });
          console.log("Firebase Admin initialized with Service Account from ENV");
        } catch (e) {
          console.error("Failed to parse FIREBASE_SERVICE_ACCOUNT env var:", e);
          admin.initializeApp({
            credential: admin.credential.applicationDefault()
          });
        }
      } else {
        admin.initializeApp({
          credential: admin.credential.applicationDefault()
        });
        console.log("Firebase Admin initialized with applicationDefault()");
      }
    }
  } catch (e) {
    console.error("Failed to initialize Firebase Admin:", e);
    // Ultimate fallback if any file read or parse fails
    try {
      admin.initializeApp({
        credential: admin.credential.applicationDefault()
      });
    } catch (finalErr) {
      console.error("Critical fallback initialization failed:", finalErr);
    }
  }
}
const db = admin.firestore();

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve favicon
app.get("/favicon.png", (req, res) => {
  const faviconPath = path.join(process.cwd(), "favicon.png");
  if (fs.existsSync(faviconPath)) {
    res.sendFile(faviconPath);
  } else {
    res.status(404).end();
  }
});

// Duitku Setup
const DUITKU_MERCHANT_CODE = process.env.DUITKU_MERCHANT_CODE || "";
const DUITKU_MERCHANT_KEY = process.env.DUITKU_MERCHANT_KEY || "";
const DUITKU_IS_PRODUCTION = process.env.DUITKU_IS_PRODUCTION === "true";
const DUITKU_CALLBACK_URL = process.env.DUITKU_CALLBACK_URL || "";

const duitkuUrl = DUITKU_IS_PRODUCTION
  ? "https://passport.duitku.com/webapi/api/merchant/v2/inquirypage"
  : "https://sandbox.duitku.com/webapi/api/merchant/v2/inquirypage";

// Helper to get Transaction ID from Duitku Merchant Order ID (DOCID-SUFFIX)
const getTxId = (merchantOrderId: string) => {
  const parts = merchantOrderId.split('-');
  return parts.length > 1 ? parts.slice(0, -1).join('-') : merchantOrderId;
};

// Duitku payment checkout (create invoice page)
app.post("/api/payment/create", async (req, res) => {
  try {
    const { orderId, amount, customerDetails, itemDetails } = req.body;
    
    if (!DUITKU_MERCHANT_CODE || !DUITKU_MERCHANT_KEY) {
      return res.status(500).json({ error: "Konfigurasi Duitku (Merchant Code / Key) belum diset di server." });
    }

    const paymentAmount = Math.round(amount);
    
    // Generate signature: MD5(merchantCode + merchantOrderId + paymentAmount + merchantKey)
    const signatureSource = DUITKU_MERCHANT_CODE + orderId + paymentAmount + DUITKU_MERCHANT_KEY;
    const signature = crypto.createHash("md5").update(signatureSource).digest("hex");

    // Dynamic fallback base URL for callback and return if callbackUrl is empty
    const origin = req.headers.referer || req.headers.origin || "https://ais-dev-ythhvwzsy7e2shzouz5t6l-124510778524.asia-southeast1.run.app";
    let baseUrl = "https://ais-dev-ythhvwzsy7e2shzouz5t6l-124510778524.asia-southeast1.run.app";
    try {
      const parsedUrl = new URL(origin);
      baseUrl = parsedUrl.origin;
    } catch (e) {
      console.error("Failed to parse origin header fallback", e);
    }

    const callbackUrl = DUITKU_CALLBACK_URL || `${baseUrl}/api/payment/callback`;
    const returnUrl = `${baseUrl}/`; // Return back to marketplace application

    console.log(`[Duitku Inquiry] Requesting invoice: orderId=${orderId}, amount=${paymentAmount}, callbackUrl=${callbackUrl}`);

    const payload = {
      merchantCode: DUITKU_MERCHANT_CODE,
      paymentAmount: paymentAmount,
      merchantOrderId: orderId,
      productDetails: itemDetails?.[0]?.name || "Pembayaran PBG Rekber",
      email: customerDetails?.email || "customer@example.com",
      phoneNumber: customerDetails?.phone || "081234567890",
      additionalParam: "",
      merchantUserInfo: "",
      callbackUrl: callbackUrl,
      returnUrl: returnUrl,
      signature: signature,
      expiryPeriod: 1440, // 24 Hours expiry
      itemDetails: itemDetails?.map((item: any) => ({
        name: item.name,
        price: Math.round(item.price),
        quantity: item.quantity || 1
      })) || [{
        name: "Pembayaran Transaksi PBG Rekber",
        price: paymentAmount,
        quantity: 1
      }]
    };

    const response = await axios.post(duitkuUrl, payload, {
      headers: {
        "Content-Type": "application/json"
      }
    });

    console.log("[Duitku Response] Received:", response.data);

    if (response.data && response.data.statusCode === "00") {
      res.json({
        token: response.data.reference,
        paymentUrl: response.data.paymentUrl,
        statusCode: response.data.statusCode,
        statusMessage: response.data.statusMessage
      });
    } else {
      res.status(400).json({ 
        error: response.data?.statusMessage || "Gagal menginisialisasi Duitku",
        statusMessage: response.data?.statusMessage,
        statusCode: response.data?.statusCode
      });
    }
  } catch (error: any) {
    console.error("[Duitku Error]:", error.response?.data || error.message);
    res.status(500).json({ error: error.response?.data?.statusMessage || error.message || "Gagal membuat invoice Duitku" });
  }
});

// Duitku Callback (Webhook)
app.post("/api/payment/callback", async (req, res) => {
  try {
    // Duitku sends data either as form-urlencoded parameters or JSON
    const {
      merchantCode,
      amount,
      merchantOrderId,
      productDetails,
      additionalParam,
      paymentMethod,
      resultCode,
      reference,
      signature
    } = req.body;

    console.log("[Duitku Callback] Received webhook parameters:", req.body);

    if (!merchantOrderId || !signature) {
      return res.status(400).send("Parameter tidak lengkap");
    }

    // Verify Callback Signature: MD5(merchantCode + amount + merchantOrderId + merchantKey)
    const localStr = (merchantCode || "") + (amount || "") + (merchantOrderId || "") + DUITKU_MERCHANT_KEY;
    const computedSignature = crypto.createHash("md5").update(localStr).digest("hex");

    if (computedSignature.toLowerCase() !== signature.toLowerCase()) {
      console.warn(`[Duitku Callback] Invalid Signature! Computed: ${computedSignature}, Received: ${signature}`);
      return res.status(401).send("Invalid Signature");
    }

    const txId = getTxId(merchantOrderId);
    console.log(`[Duitku Callback] Signature Verified! OrderID: ${merchantOrderId} -> TxID: ${txId}, Result: ${resultCode}`);

    const txRef = db.collection('transactions').doc(txId);
    const txDoc = await txRef.get();

    if (!txDoc.exists) {
      console.error(`[Duitku Callback] Transaction doc ${txId} not found in Firestore`);
      return res.status(404).send("Transaction not found");
    }

    if (resultCode === "00") {
      // Payment Successful
      console.log(`[Duitku Callback] Payment Success! Updating transaction ${txId} to ACTIVE / settlement`);
      
      await txRef.update({
        status: "ACTIVE",
        paymentStatus: "settlement",
        duitkuReference: reference || "",
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Insert message to system notifying both parties that payment is received
      await txRef.collection('messages').add({
        senderId: 'system',
        text: `🟢 [PEMBAYARAN BEHASIL] Pembayaran otomatis via Duitku sebesar Rp ${Number(amount).toLocaleString('id-ID')} telah berhasil diterima dan diverifikasi oleh sistem. Status transaksi kini AKTIF. Penjual dipersilakan untuk menyerahkan detail akun kepada pembeli.`,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      console.log(`[Duitku Callback] Transaction ${txId} is now ACTIVE!`);
    } else {
      console.log(`[Duitku Callback] Payment failed / pending with resultCode: ${resultCode}`);
      await txRef.update({
        paymentStatus: resultCode === "01" ? "pending" : "failed",
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    // Tell Duitku we successfully processed the callback
    res.status(200).send("OK");
  } catch (error: any) {
    console.error("[Duitku Callback Error]:", error);
    res.status(500).send("Callback processing failed: " + error.message);
  }
});

// Fonnte Setup
const FONNTE_API_KEY = process.env.FONNTE_API_KEY;

// Fonnte OTP (WhatsApp)
app.post("/api/otp/send", async (req, res) => {
  try {
    const { phone, code } = req.body;
    if (!FONNTE_API_KEY) throw new Error("Fonnte API Key missing");

    await axios.post("https://api.fonnte.com/send", {
      target: phone,
      message: `[PBG Rekber] Kode OTP Anda adalah: ${code}. Jangan sebarkan kode ini!`,
    }, {
      headers: {
        Authorization: FONNTE_API_KEY,
      }
    });

    res.json({ status: "sent" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Vite Middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
