# Vercel Dual-Project Monorepo Deployment Guide

**The Sweet Fix – Home Bakes** uses a monorepo architecture so the customer storefront and administrator portal deploy from **one GitHub repository** into **two independent Vercel projects** sharing Firebase project **`sweet-fix-home-bakes`**.

---

## 1. Customer Storefront (`sweet-fix.vercel.app`)

Create a new Vercel project connected to your GitHub repository with these exact settings:

| Setting | Value |
| --- | --- |
| **Project Name** | `sweet-fix` (or custom domain `sweet-fix.vercel.app`) |
| **Framework Preset** | `Vite` |
| **Root Directory** | `apps/storefront` |
| **Include files outside the Root Directory** | `Enabled` *(Vercel monorepo default — required for `shared/`)* |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Install Command** | `npm install` |

### Storefront Environment Variables (Vercel Project → Settings → Environment Variables)
Add these for **Production**, **Preview**, and **Development**:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN` (`sweet-fix-home-bakes.firebaseapp.com`)
- `VITE_FIREBASE_PROJECT_ID` (`sweet-fix-home-bakes`)
- `VITE_FIREBASE_STORAGE_BUCKET` (`sweet-fix-home-bakes.firebasestorage.app`)
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`
- `VITE_FIREBASE_FUNCTIONS_REGION` = `asia-south1`
- `VITE_ENABLE_GOOGLE_AUTH` = `true` *(when Google Sign-In is enabled in Firebase Authentication)*

---

## 2. Admin Portal (`sweet-fix-admin.vercel.app`)

Import the **exact same GitHub repository** a second time in Vercel to create a second independent project:

| Setting | Value |
| --- | --- |
| **Project Name** | `sweet-fix-admin` (`sweet-fix-admin.vercel.app`) |
| **Framework Preset** | `Vite` |
| **Root Directory** | `apps/admin` |
| **Include files outside the Root Directory** | `Enabled` *(required for `shared/`)* |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Install Command** | `npm install` |

### Admin Environment Variables
Add the same Firebase Web App variables plus the storefront URL:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN` (`sweet-fix-home-bakes.firebaseapp.com`)
- `VITE_FIREBASE_PROJECT_ID` (`sweet-fix-home-bakes`)
- `VITE_FIREBASE_STORAGE_BUCKET` (`sweet-fix-home-bakes.firebasestorage.app`)
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`
- `VITE_FIREBASE_FUNCTIONS_REGION` = `asia-south1`
- `VITE_STOREFRONT_URL` = `https://sweet-fix.vercel.app`

---

## 3. Firebase Authorized Domains
In **Firebase Console → Authentication → Settings → Authorized domains**, add both domains:
- `sweet-fix.vercel.app`
- `sweet-fix-admin.vercel.app`

---

## 4. Security & SPA Notes
- **Admin Root URL**: Opening `https://sweet-fix-admin.vercel.app/` directly renders the Admin Login page and redirects verified admins (`admins/{uid}` with `role === "admin"` and `active === true`) to `/dashboard`.
- **No 404 on Refresh**: Both `apps/storefront/vercel.json` and `apps/admin/vercel.json` include SPA rewrites to `/index.html`.
- **Search Engine Isolation**: `apps/admin/index.html`, `apps/admin/public/robots.txt`, and `apps/admin/vercel.json` (`X-Robots-Tag`) enforce `noindex, nofollow, noarchive` on all admin URLs.
- **No Secrets in Frontend Bundles**: Only public `VITE_FIREBASE_*` keys are exposed client-side; `productCosts`, `admins`, `orders`, and Cloud Functions remain protected by Firebase Security Rules and Firebase Admin SDK on the server.
