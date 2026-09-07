# PrintFlow — Agent & Developer Onboarding Guide

Welcome to the **PrintFlow** codebase! This guide contains all architectural, operational, and development guidelines required for any AI agent or software engineer to quickly understand, develop, debug, and maintain PrintFlow.

---

## 1. Quick Orientation & Essential Commands

### Environment Nuances (Windows / PowerShell)
- **OS & Shell:** Windows with PowerShell.
- **Node & NPM Executable:** When invoking npm or npx commands in PowerShell, always invoke `npm.cmd` or `npx.cmd` (due to PowerShell script execution policies restricting `.ps1` files).
- **Default Ports:**
  - **Backend Server:** Port `5050` (serving both `/api/v1/*` and static SPA from `public_html`).
  - **Frontend Dev Server (Vite):** Port `3000` (proxies `/api` to `http://localhost:5050`).
  - *Note:* Port `5000` is reserved on this machine by an external service (`HRM`), so always preserve `5050` as the default PrintFlow server port.

### Core CLI Commands (Run from Monorepo Root)
```powershell
# 1. Install all dependencies across workspaces
npm.cmd install

# 2. Run both frontend and backend concurrently in development mode
npm.cmd run dev

# 3. Individual dev modes
npm.cmd run dev:web       # Starts Vite dev server on http://localhost:3000
npm.cmd run dev:server    # Starts backend with tsx watcher on http://localhost:5050

# 4. Production Build (Builds web directly into server/public_html, then compiles server)
npm.cmd run build

# 5. Start production single-process runtime
npm.cmd run start         # Runs compiled 'node apps/server/dist/server.js'

# 6. Database Migrations
npm.cmd run migrate       # Runs TypeORM migrations
```

---

## 2. Monorepo Architecture & Directory Map

The monorepo uses npm workspaces configured in the root [`package.json`](file:///d:/tshul/projects/print-flow/package.json).

```text
printflow/
├── package.json               # Root scripts (dev, build, start, migrate)
├── tsconfig.base.json         # Base TypeScript options (ES2022, decorators, strict)
├── reference_file.md          # Up-to-date system reference specification
├── agent_guide.md             # This onboarding guide
├── task_track.md              # Active progress and roadmap task list
├── apps/
│   ├── web/                   # Frontend SPA (React + TypeScript + Tailwind)
│   │   ├── vite.config.ts     # Direct build target: ../server/public_html
│   │   ├── tailwind.config.js # Font config: Mukta, Noto Sans Devanagari
│   │   └── src/
│   │       ├── components/    # Reusable UI primitives (Button, Input, Table, etc.)
│   │       ├── locales/       # devanagari.json and i18n.ts helpers
│   │       ├── modules/       # Domain views: dashboard, print-ops, accounting, payroll
│   │       ├── routes/        # React Router routes and AppLayout shell
│   │       ├── services/      # TanStack Query hooks & REST API client
│   │       ├── App.tsx        # QueryClientProvider & RouterProvider
│   │       └── main.tsx       # DOM mount
│   └── server/                # Backend API & Static Host (Node + Express + TypeORM)
│       ├── public_html/       # Production web root populated by apps/web build
│       │   ├── index.html     # SPA entry point
│       │   └── assets/        # Compiled JS and CSS bundles
│       └── src/
│           ├── config/        # env.config.ts (Port 5050) & database.config.ts (UTF-8)
│           ├── database/      # data-source.ts (TypeORM DataSource & resilient init)
│           ├── middlewares/   # logging, error, staticFile, spaFallback
│           ├── modules/       # Domain modules (common, print-ops, accounting, payroll, settings)
│           └── server.ts      # Server bootstrap entry point
```

---

## 3. The Single-Process Production Pattern

The application is engineered to deploy and run as a **single Node.js process**:
1. When running `npm.cmd run build`, `apps/web/vite.config.ts` compiles the React SPA directly into `apps/server/public_html/`.
2. The server (`apps/server/src/server.ts`) mounts:
   - REST API routes at `/api/v1/*`.
   - Static asset middleware serving `apps/server/public_html/`.
   - Wildcard fallback (`/* → public_html/index.html`) using `spaFallbackMiddleware` for React Router navigation.
   - **Crucial Rule:** Any route beginning with `/api/` is **never** intercepted by the SPA fallback, ensuring standard 404/500 JSON errors for API requests.

---

## 4. Strict Devanagari Script (नेपाली / देवनागरी) Rules

> [!IMPORTANT]
> **Zero Hardcoded English in UI**: All visual text presented to the user must be strictly in the **Devanagari script** (नेपाली). This includes buttons, navigation items, card titles, form labels, placeholders, table headers, status badges, and alert banners.

### Localization Best Practices:
1. **Central Dictionary:** Keep all UI strings organized by domain in [`apps/web/src/locales/devanagari.json`](file:///d:/tshul/projects/print-flow/apps/web/src/locales/devanagari.json).
2. **Access via Typed Helper:** Import `{ t }` from `@/locales/i18n` or `../../locales/i18n`.
3. **Numerals:** Convert numbers in UI displays to Devanagari numerals (०, १, २, ३, ४, ५, ६, ७, ८, ९) using `toNepaliDigits(value)`.
4. **Currency:** Format currency with Nepali Rupee prefix using `formatNepaliCurrency(amount)` (outputs e.g. `रु. १,२५,०००`).
5. **Typography:** Body and components use `'Mukta', 'Noto Sans Devanagari', sans-serif` linked via Google Fonts in `apps/web/index.html`.

---

## 5. Backend Architecture & Domain Patterns

### Database & Resilient Startup Pattern
- **ORM:** TypeORM with PostgreSQL.
- **Character Encoding:** Forced `UTF-8` client encoding in `database.config.ts` to guarantee Unicode integrity for Devanagari text.
- **Resilient Fallback:** In `apps/server/src/database/data-source.ts`, `initDatabase()` tests PostgreSQL connectivity. If PostgreSQL is offline (e.g. fresh local clone without Docker/Postgres running), it logs a clear diagnostic notice and falls back to a seeded in-memory domain store. This ensures the full application stack and UI remain testable out-of-the-box.

### Standard Response Envelope
All API endpoints must return the standardized response format:
```typescript
interface ApiResponseEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: any;
  timestamp: string;
}
```
- Success helper: `sendSuccess(res, data, 'सन्देश', statusCode)`
- Error helper: `sendError(res, 'त्रुटि सन्देश', statusCode, error)`

### Common Base Entity
Entities in `modules/*/` extend `BaseEntity` (`modules/common/base.entity.ts`):
- `id`: UUID primary key (`@PrimaryGeneratedColumn('uuid')`)
- `createdAt`: Timestamp with timezone (`@CreateDateColumn`)
- `updatedAt`: Timestamp with timezone (`@UpdateDateColumn`)
- `deletedAt`: Soft-delete timestamp (`@DeleteDateColumn`)

---

## 6. Domain Modules Breakdown

### 1. Print Operations (`print-ops`)
- **Job Orders:** Tracks customer, order number (`PF-२०८१-XXX`), quantity, paper type, unit rate, total, delivery date, notes, and stages.
- **Workflow Pipeline:** Template-driven progression:
  - Default: `नयाँ` ➔ `डिजाइन` ➔ `प्लेट` ➔ `छपाई` ➔ `फिनिसिङ` ➔ `सम्पन्न`
- **Paper Stock Inventory:** Tracks brand, GSM, sheet size, reams in stock, reorder thresholds, and price per ream.

### 2. Accounting & Finance (`accounting`)
- **Invoices:** Bound directly to Job Orders.
- **13% Nepal VAT:** Automatically computes 13% VAT on taxable subtotal (`subtotal * 0.13`) and sets `grandTotal = subtotal + vatAmount`.
- **Chart of Accounts:** Classified under `सम्पत्ति` (Asset), `दायित्व` (Liability), `आम्दानी` (Revenue), and `खर्च` (Expense).
- **Double-Entry Journal Vouchers:** Debit/credit bookkeeping records.

### 3. Payroll & HR (`payroll`)
- **Employees:** Code, Nepali name, designation (e.g., अफसेट अपरेटर, डिजाइनर, बाइन्डर), contact, base monthly salary, status.
- **Timecards & Attendance:** Daily logging (`उपस्थित`, `अनुपस्थित`, `बिदा`, `आधा_दिन`), overtime hours.
- **Salary Computation:** Automatic base wage, overtime calculation, deductions (tax/SSF), and net wage payouts.

### 4. Administrative Settings (`settings`) — Upcoming Roadmap
- **Custom Order Types:** Book, Calendar, Stamp, Visiting Card, General Sheet Print.
- **Dynamic Form Schema:** Per-type custom fields stored flexibly in `jsonb`.
- **Workflow Pipeline Builder:** Department sequence and handoff configuration.

---

## 7. Testing & Verification Checklist for Agents

When implementing changes or adding new modules:
1. **Frontend Type-Check & Build:**
   ```powershell
   npm.cmd run build:web
   ```
   Must compile cleanly without TypeScript errors and generate assets into `apps/server/public_html/`.
2. **Server Type-Check & Build:**
   ```powershell
   npm.cmd run build:server
   ```
   Must compile TypeScript cleanly into `apps/server/dist/`.
3. **End-to-End Build:**
   ```powershell
   npm.cmd run build
   ```
4. **Live Endpoint Sanity Test:**
   Start the server and test:
   - `GET http://localhost:5050/api/v1/health`
   - `GET http://localhost:5050/` (Serves React SPA HTML)
   - `GET http://localhost:5050/orders` (Serves React SPA HTML via wildcard)
   - `GET http://localhost:5050/api/v1/invalid-route` (Returns 404 JSON, NOT HTML)
   - Relevant domain module endpoints.
5. **Devanagari Verification:**
   Ensure all new UI elements are strictly in Devanagari script with zero hardcoded English labels.
