# The Sweet Fix – Home Bakes (Monorepo)

Artisan brownie bakery platform powered by **React**, **TypeScript**, **Vite**, **Tailwind CSS v4**, and **Firebase** (`sweet-fix-home-bakes`), separated into two independently deployable Vercel applications.

---

## Project Folder Structure

```text
bakes/
├── apps/
│   ├── storefront/          # Customer website (https://sweet-fix-home-bakes.vercel.app/)
│   │   ├── public/          # Storefront images, robots.txt & hero background video
│   │   ├── src/
│   │   │   ├── components/  # Storefront-only UI (AuthShell, ProductCard)
│   │   │   ├── context/     # Customer CartContext & read-only CatalogContext
│   │   │   ├── layouts/     # StorefrontNavbar, StorefrontFooter, MobileBottomNav
│   │   │   ├── pages/       # auth/ (Login, Register, Reset) & storefront/ pages
│   │   │   ├── routes/      # CustomerGuard & Storefront AppRoutes
│   │   │   └── styles/      # App Tailwind v4 entry importing shared theme
│   │   ├── index.html
│   │   ├── package.json
│   │   └── vite.config.ts   # Outputs production bundle -> ../../dist
│   │
│   └── admin/               # Standalone admin portal (sweet-fix-admin)
│       ├── public/          # Admin product fallback thumbnails & disallow robots.txt
│       ├── src/
│       │   ├── context/     # Admin CatalogContext (CRUD + productCosts merge)
│       │   ├── layouts/     # AdminLayout, AdminSidebar, AdminTopbar
│       │   ├── pages/       # AdminLoginPage (/), Dashboard, Products, Orders, Offers, etc.
│       │   ├── routes/      # AdminGuard (admins/{uid} role & active check) & AppRoutes
│       │   └── styles/      # App Tailwind v4 entry importing shared theme
│       ├── index.html       # Includes noindex, nofollow, noarchive metadata
│       ├── package.json
│       └── vite.config.ts   # Outputs production bundle -> ../../dist-admin
│
├── shared/                  # Shared modules imported as @shared/* by both apps
│   ├── components/          # Reusable UI primitives (ui/) & brand components (common/)
│   ├── context/             # Shared Firebase AuthContext
│   ├── hooks/               # useDocumentTitle (with optional noIndex)
│   ├── lib/                 # firebase config, formatters, invoice, orderStatus, validation
│   ├── services/            # Firestore & Cloud Functions service layer
│   ├── styles/              # Design palette (#FAF7F2, #3B2A20, #9C7650, #E9E1D6, #111111)
│   └── types/               # Shared bakery TypeScript interfaces
│
├── functions/               # Firebase Cloud Functions v2 (pricing, capacity, atomic orders)
├── scripts/                 # Firestore seed, dev dual-server launcher & build verifier
├── docs/                    # Setup & deployment documentation
│   ├── FIREBASE_SETUP.md
│   └── VERCEL_DEPLOYMENT.md
├── backups/                 # Archived SQL migrations & pre-monorepo backup
├── firebase.json            # Firebase rules, indexes & functions configuration
├── firestore.rules          # Firestore security rules (admins/{uid} & productCosts isolation)
├── firestore.indexes.json
├── storage.rules            # Firebase Storage upload & invoice access rules
├── vercel.json              # Root SPA rewrite & Vite preset for Vercel deployments
└── package.json             # Monorepo workspace root scripts
```

---

## Local Development

Run **both** the customer storefront and admin portal together from `d:\bakes`:

```powershell
npm run dev
```

- **Customer Storefront**: `http://localhost:5173/`
- **Admin Portal**: `http://localhost:5174/` *(Admin login is the root URL `/` on port `5174`)*

To start a single app individually:

```powershell
npm run dev:storefront   # Storefront only on port 5173
npm run dev:admin        # Admin portal only on port 5174
```

---

## Production Builds & Linting

```powershell
npm run lint             # ESLint across storefront & admin
npm run build            # Builds storefront -> dist/ & verifies dist/index.html
npm run build:admin      # Builds admin -> dist-admin/ & verifies dist-admin/index.html
```

---

## Documentation

- [Firebase Setup & Admin Promotion Guide](docs/FIREBASE_SETUP.md)
- [Vercel Dual-Project Deployment Guide](docs/VERCEL_DEPLOYMENT.md)
