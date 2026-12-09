# Vercel Deployment Guide — The Sweet Fix – Home Bakes

The customer storefront and admin portal are deployed together as **one Vite SPA** on Vercel (`https://sweet-fix-home-bakes.vercel.app/`) connected to **`Jerin-45/bakes-`** and Firebase project **`sweet-fix-home-bakes`**.

Root [`vercel.json`](../vercel.json) configures `"framework": "vite"`, `"buildCommand": "npm run build"`, `"outputDirectory": "dist"`, SPA `"rewrites"` (preventing 404s on `/about`, `/admin`, `/admin/login`, `/admin/dashboard`), and `X-Robots-Tag: noindex, nofollow, noarchive` on `/admin/(.*)`.

---

## Vercel Project Settings

| Setting | Value |
| --- | --- |
| **Root Directory** | `.` *(Repository Root)* |
| **Framework Preset** | `Vite` |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |

### Environment Variables
Add these in **Vercel Project → Settings → Environment Variables**:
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

## Firebase Authorized Domains
Ensure your live domain (`sweet-fix-home-bakes.vercel.app`) is added under **Firebase Console → Authentication → Settings → Authorized domains**.
