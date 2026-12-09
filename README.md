# The Sweet Fix – Home Bakes

Artisan small-batch brownie & blondie e-commerce website built with **React**, **TypeScript**, **Vite**, **Tailwind CSS v4**, and **Firebase** (`sweet-fix-home-bakes`).

Customer storefront and admin portal run cleanly on the **same domain/URL**:
- **Customer Storefront:** `/` (home), `/products` (product list), `/cart` (cart), `/orders` (my orders — login required), `/login` (login page for everyone), `/register` (customer signup)
- **Admin Portal (direct URL access, admin only):** `/admin` (dashboard), `/admin/orders`, `/admin/products`, `/admin/customers` (plus `/admin/offers`, `/admin/inventory`, `/admin/expenses`, `/admin/reports`, `/admin/settings`)

---

## Project Structure

```text
bakes/
├── public/                 # Static public files (hero video, product images, robots.txt)
├── src/
│   ├── assets/             # Stylesheets, design tokens & theme assets (index.css)
│   ├── components/         # Reusable UI (auth/, common/, ui/)
│   ├── pages/              # Screen components (storefront/, admin/, auth/, NotFoundPage)
│   ├── layouts/            # App & dashboard shells (StorefrontLayout, AdminLayout, navs, sidebar)
│   ├── services/           # Firebase calls (Firestore, Storage & Cloud Functions)
│   ├── hooks/              # Custom React hooks (useDocumentTitle)
│   ├── context/            # Global state (AuthContext, CartContext, CatalogContext)
│   ├── routes/             # AppRoutes, CustomerGuard, AdminGuard
│   ├── types/              # TypeScript domain interfaces
│   ├── utils/              # Helpers & validators (cn, formatters, invoice, orderStatus, validation)
│   ├── firebase.ts         # Firebase config and initialization
│   ├── App.tsx
│   └── main.tsx
├── functions/              # Firebase Cloud Functions v2 (orders, pricing, capacity)
├── scripts/                # Firestore seed script & post-build verifier
├── docs/                   # Setup & deployment documentation
├── .env.local              # Local Firebase Web App environment variables (ignored by Git)
├── .env.example
├── .gitignore
├── firebase.json
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── package.json
├── vercel.json
└── README.md
```

---

## Local Development

```powershell
npm run dev        # Runs unified site on http://localhost:8080/
npm run lint       # ESLint check
npm run build      # TypeScript check + Vite production build -> dist/
npm run preview    # Preview dist/ locally
```

- Storefront URL example: `http://localhost:8080/about`
- Admin Portal URL: `http://localhost:8080/admin`

---

## Documentation
- [Firebase Setup & Admin Verification Guide](docs/FIREBASE_SETUP.md)
- [Vercel Deployment Guide](docs/VERCEL_DEPLOYMENT.md)
