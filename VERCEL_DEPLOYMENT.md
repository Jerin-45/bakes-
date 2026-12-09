# Vercel Dual-Project Monorepo Deployment Guide

**The Sweet Fix – Home Bakes** deploys both applications from the **`Jerin-45/bakes-`** GitHub repository as two independent Vercel projects sharing Firebase project **`sweet-fix-home-bakes`**.

Shared root [`vercel.json`](vercel.json) sets `"framework": "vite"` and SPA `rewrites` without overriding `buildCommand` or `outputDirectory`, so each Vercel project uses its own build command and output directory independently.

---

## 1. Customer Storefront (`sweet-fix-home-bakes.vercel.app`)

In **Vercel Project → Settings → Build & Deployment**:

| Setting | Value |
| --- | --- |
| **Root Directory** | `.` *(Repository Root)* |
| **Framework Preset** | `Vite` |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` *(default)* |
| **Output Directory** | `dist` *(Vite default or Override ON → `dist`)* |

### Environment Variables
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN` (`sweet-fix-home-bakes.firebaseapp.com`)
- `VITE_FIREBASE_PROJECT_ID` (`sweet-fix-home-bakes`)
- `VITE_FIREBASE_STORAGE_BUCKET` (`sweet-fix-home-bakes.firebasestorage.app`)
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`
- `VITE_FIREBASE_FUNCTIONS_REGION` = `asia-south1`
- `VITE_ENABLE_GOOGLE_AUTH` = `true`

---

## 2. Admin Portal (`sweet-fix-admin`)

In **Vercel Project → Settings → Build & Deployment**:

| Setting | Value |
| --- | --- |
| **Root Directory** | `.` *(Repository Root)* |
| **Framework Preset** | `Vite` |
| **Install Command** | `npm install` |
| **Build Command** | **Override ON** → `npm run build:admin` |
| **Output Directory** | **Override ON** → `dist-admin` |

### Environment Variables
Add the same `VITE_FIREBASE_*` keys plus:
- `VITE_STOREFRONT_URL` = `https://sweet-fix-home-bakes.vercel.app`

---

## 3. Firebase Authorized Domains
In **Firebase Console → Authentication → Settings → Authorized domains**, ensure both Vercel domains are listed:
- `sweet-fix-home-bakes.vercel.app`
- `sweet-fix-admin.vercel.app`
