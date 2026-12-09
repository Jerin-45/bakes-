# Firebase Setup Guide — The Sweet Fix – Home Bakes

Complete setup checklist for connecting the website to your Firebase project (**Authentication**, **Cloud Firestore**, **Firebase Storage**, and **Cloud Functions**).

---

## 1. Configure `.env.local`
Open `.env.local` in the project root and paste your Web App config from **Firebase Console → Project Settings → General → Your apps**:

```env
VITE_FIREBASE_API_KEY=your-firebase-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
VITE_FIREBASE_APP_ID=your-firebase-app-id
VITE_FIREBASE_FUNCTIONS_REGION=asia-south1
VITE_ENABLE_GOOGLE_AUTH=true
```

---

## 2. Enable Firebase Services in the Firebase Console
1. **Authentication → Sign-in method**: Enable **Email/Password** (and **Google** if `VITE_ENABLE_GOOGLE_AUTH=true`).
2. **Cloud Firestore**: Create a Firestore database (recommended region: `asia-south1`).
3. **Firebase Storage**: Enable default Storage bucket.
4. **Upgrade to Blaze Plan** (required for deploying Cloud Functions v2).

---

## 3. Deploy Firestore Rules, Storage Rules & Cloud Functions
Install the Firebase CLI and deploy:

```powershell
npm install -g firebase-tools
firebase login
firebase use --add   # select your Firebase project
cd functions
npm install
npm run build
cd ..
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```

---

## 4. Seed Business Data to Firestore
Data migrated from Supabase (`storeSettings/main`, `counters/orders`, `categories`, `deliveryZones`, `offers`, and the 11 opening-offer `products` `TSF-001`–`TSF-011`):

1. Download a Firebase Admin service account JSON (keep it strictly outside the repo and never commit it) or authenticate with `gcloud auth application-default login`.
2. Run from `d:\bakes` (ensuring `firebase-admin` is resolvable from `functions/node_modules` or root):
   ```powershell
   $env:NODE_PATH="d:\bakes\functions\node_modules"
   node scripts/seedFirestore.mjs
   ```

---

## 5. Authorised Admin Account (`admins/{uid}`)
1. Create the administrator user in **Firebase Console → Authentication → Users** (copy their **UID**).
2. In **Firebase Console → Cloud Firestore**, create the `admins` collection with document ID = `<admin-uid>`:
   - `role`: `"admin"` (string)
   - `active`: `true` (boolean)
   - `name`: `"Sweet Fix Admin"` (string)
   - `email`: administrator email (string)
3. Deploy `firestore.rules` and `storage.rules`, then sign in at `/admin/login`.
