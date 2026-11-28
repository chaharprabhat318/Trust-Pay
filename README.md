# TrustPay

> **"Verify the QR. Detect the risk. Pay securely, even with limited connectivity."**

TrustPay is a security-first digital payment application built to protect users from fraudulent QR codes, suspicious transactions, and unreliable internet connectivity.

## Core Modules

1. **Suspicious QR Payment Detector**
   - Camera & image-upload QR scanning (`html5-qrcode`)
   - HMAC-SHA256 signed QR payload generation (`qrcode`)
   - 5-step verification pipeline checking payload structure, signature integrity, phishing URLs, merchant name mismatches, and community fraud reports
   - Never auto-opens URLs or initiates payments without explicit user confirmation

2. **Real-Time Fraud Detection Engine**
   - Explainable 0–100 risk scoring across amount anomalies, new recipients, transaction velocity, merchant trust scores, balance percentage, and active fraud reports
   - Interactive fraud network graph powered by **Cytoscape.js**
   - Risk distribution and 30-day attempt analytics via **Recharts**

3. **Connectivity-Adaptive Offline Payment System**
   - Progressive Web App (PWA) with Service Worker caching
   - Client-side **ECDSA P-256** transaction signing via Web Crypto API
   - **IndexedDB** offline transaction queue with automatic sync on reconnection

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Lucide React, Recharts, Cytoscape.js, `html5-qrcode`, `qrcode`, `idb`
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, JWT, Helmet, Rate Limiting

## Getting Started

```bash
# 1. Install all dependencies
npm run install-all

# 2. Seed demo data (requires MongoDB running locally on port 27017)
npm run seed

# 3. Start backend + frontend concurrently
npm run dev
```

### Demo Credentials
- **Email:** `alice@trustpay.com`
- **Password:** `password123`
