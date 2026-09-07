# PrintFlow — System Architecture & Reference Specification

## 1. System Overview & Objective
**PrintFlow** is an enterprise-grade, modular print-shop and press management software designed specifically for commercial printing presses, publishing houses, and packaging/stamp manufacturing operations.

The system is architected as a high-performance monorepo with an integrated single-process production runtime:
- The React Single Page Application (SPA) builds directly into the backend server's static web root (`apps/server/public_html/`).
- The production server executes **only the backend Node.js runtime**, which concurrently serves the compiled Single Page Application and the isolated `/api/v1/*` REST endpoints.
- All visual UI text, navigation, actions, form controls, tables, badges, and system alerts are strictly displayed in the **Devanagari script** (नेपाली / देवनागरी).
- The domain architecture follows a clean modular pattern with explicit abstraction layers ready for plug-and-play extensions: **Print Operations (`print-ops`)**, **Administrative Settings (`settings`)**, **Accounting & Finance (`accounting`)**, and **Payroll & Human Resources (`payroll`)**.

---

## 2. Technical Stack Specifications

* **Repository Model:** Monorepo using workspace orchestration (`apps/web` and `apps/server`).
* **Frontend:** React (v18/19), TypeScript (strict mode), Tailwind CSS, React Router (v6+), TanStack Query (React Query v5), Lucide React.
* **Backend:** Node.js, Express.js (or NestJS), TypeScript (strict mode), TypeORM.
* **Database & Encodings:** Relational database (PostgreSQL / MySQL 8.x) configured with UTF-8 character encoding (`UTF8` in PostgreSQL, `utf8mb4` / `utf8mb4_unicode_ci` in MySQL) to guarantee lossless storage, indexing, and querying of Devanagari script.
* **Validation & Data Integrity:** Runtime schema validation (Zod) on incoming payloads and TypeORM entity models with UUID primary keys and audit columns.
* **Internationalization:** Centralized type-safe dictionary layer (`devanagari.json` / `i18n.ts`) strictly configured for Devanagari strings, Devanagari numeral conversions (०-९), and Nepali currency formatting.
* **Deployment Pattern:** Single-process execution. Frontend build outputs directly to `apps/server/public_html/`. The backend serves static assets with a wildcard fallback (`/* → index.html`) for client-side routing, alongside an isolated API mount point (`/api/v1/*`).

---

## 3. Structural & Architectural Layout

```text
printflow/
├── package.json               # Root workspace scripts: dev, build, start, migrate
├── tsconfig.base.json         # Shared base TypeScript configurations
├── reference_file.md          # Complete project reference specifications
├── agent_guide.md             # Developer & agent onboarding guide
├── task_track.md              # Live project progress & roadmap tracker
├── apps/
│   ├── web/                   # React + TypeScript + Tailwind SPA
│   │   ├── package.json
│   │   ├── vite.config.ts     # Configured to output build directly to ../server/public_html
│   │   ├── tailwind.config.js # Configured with Mukta & Noto Sans Devanagari fonts
│   │   ├── postcss.config.js
│   │   ├── tsconfig.json
│   │   ├── index.html
│   │   └── src/
│   │       ├── assets/
│   │       ├── components/    # Reusable UI primitives (Button, Input, Select, Modal, Table, etc.)
│   │       ├── locales/       # Devanagari translation dictionaries (devanagari.json, i18n.ts)
│   │       ├── modules/       # Domain modules (dashboard, print-ops, accounting, payroll, settings)
│   │       ├── routes/        # React Router path definitions & persistent AppLayout
│   │       ├── services/      # API clients & TanStack Query hooks
│   │       ├── App.tsx        # App root with QueryClientProvider & RouterProvider
│   │       └── main.tsx
│   └── server/                # Node.js + TypeORM + Express application
│       ├── package.json
│       ├── tsconfig.json
│       ├── .env & .env.example# Server & database environment variables
│       ├── public_html/       # Production destination for frontend dist assets
│       │   ├── index.html     # Compiled SPA entry point
│       │   └── assets/        # Compiled JS and CSS bundles
│       └── src/
│           ├── config/        # Environment, Database, and Static Path configs
│           ├── database/      # Data-source setup, migrations, naming strategies
│           ├── modules/       # Modular backend features
│           │   ├── common/    # Base entities, audit columns, pagination & response utilities
│           │   ├── print-ops/ # Core print workflow, job orders, paper stocks
│           │   ├── settings/  # Custom order types, form schemas, pipeline configurations
│           │   ├── accounting/# Chart of accounts, ledgers, invoice bindings, 13% VAT
│           │   └── payroll/   # Employees, timecards, attendance, salary computations
│           ├── middlewares/   # Error handling, logging, static file serving with SPA fallback
│           └── server.ts      # Server bootstrap entry point
```

---

## 4. UI/UX & Localization Standards

1. **Strict Devanagari Script (नेपाली / देवनागरी):**
   - Every user-facing UI element must strictly be rendered in Devanagari script.
   - Includes navigation bars, buttons, headers, inputs, placeholders, status tags, badges, modals, tooltips, and notification toasts.
   - Zero hardcoded English strings in UI views.
2. **Devanagari Typography:**
   - Primary font stack: `'Mukta'`, `'Noto Sans Devanagari'`, sans-serif.
   - High legibility across desktop, tablet, and mobile displays.
3. **Numerals and Currencies:**
   - Numerical data formatted with Devanagari numerals (०, १, २, ३, ४, ५, ६, ७, ८, ९) via `toNepaliDigits()`.
   - Monetary values formatted with standard Nepali notation: `रु. १,२५,०००` via `formatNepaliCurrency()`.

---

## 5. Domain Modules & Functional Specifications

### A. Dynamic Order Management & Configurable Workflows (`print-ops`)
1. **Multi-Nature Order Types:**
   - Support for distinct commercial print categories:
     - **Book / Magazine (पुस्तक / पत्रिका छपाई)**
     - **Calendar (भित्ते / टेबल क्यालेन्डर)**
     - **Stamp / Seal (रबर / नाइलन छाप)**
     - **Visiting Card (भिजिटिङ कार्ड)**
     - **General Sheet Print (सामान्य छपाई)**
     - **Custom Order Types (प्रशासकले परिभाषित गरेका नयाँ प्रकारहरू)**
2. **Dynamic Form Schema:**
   - Baseline Nepali print job order form (job title, customer, mobile, quantity, rate, delivery date).
   - Type-specific custom field schema (e.g. page count, binding type, inner/cover paper GSM for books; dimensions, rubber/nylon type, handle type, ink color for stamps).
   - Storage handles dynamic custom attributes using structured `jsonb` or extensible schema mapping while preserving full backward compatibility.
3. **Configurable Workflow Pipelines:**
   - Workflow stages and department sequences are template-driven per order type rather than hardcoded:
     - *Book Pipeline Example:* डिजाइन ➔ सीटीपी प्लेट ➔ छपाई ➔ फोल्डिङ ➔ बाइन्डिङ ➔ सम्पन्न
     - *Stamp Pipeline Example:* डिजाइन ➔ लेजर कटिङ / माउन्टिङ ➔ सम्पन्न
     - *General Sheet Print Example:* डिजाइन ➔ प्लेट ➔ छपाई ➔ फिनिसिङ ➔ सम्पन्न
   - Kanban boards, handoff queues, stage transitions, and dashboard reports dynamically adapt to each order's specific pipeline.
4. **Job Sheets & Documentation:**
   - Generation of printable A4 Job Order production sheets and delivery receipts containing type-specific specifications, QR tracking tokens, and department checkpoints.

### B. Administrative Settings (`settings`)
1. **Order Type Registry:**
   - Interface to create, modify, view, and archive custom order types.
2. **Dynamic Form Builder:**
   - Interface to manage type-specific custom fields (text, number, select, boolean) associated with each order type.
3. **Workflow Pipeline Builder:**
   - Interface to configure department sequences, stage names, and transition rules per order type.

### C. Accounting & Financial Foundation (`accounting`)
1. **Invoice Pipeline:**
   - Invoices directly bound to production Job Orders.
2. **13% Nepal VAT Engine:**
   - Automated calculation of taxable amount (करयोग्य रकम), 13% VAT (मूल्य अभिवृद्धि कर १३%), and final grand total (अन्तिम कुल रकम).
3. **Accounting Ledger Foundation:**
   - Chart of Accounts (सम्पत्ति, दायित्व, आम्दानी, खर्च).
   - General Ledger with double-entry debit and credit journal vouchers.
4. **Extensible Cost & Pricing Engine:**
   - Infrastructure ready for parametric pricing rules based on dynamic order parameters (size, material, impressions, finishing).

### D. Payroll & Human Resources (`payroll`)
1. **Employee Master Directory:**
   - Staff records with Devanagari nomenclature, designations (e.g., मेसिन अपरेटर, डिजाइनर, बाइन्डर), contact numbers, and base monthly wages.
2. **Daily Attendance & Timecards:**
   - Daily attendance tracking (उपस्थित, अनुपस्थित, बिदा, आधा दिन) linked to production departments and overtime hours.
3. **Payroll Computation Engine:**
   - Automatic calculation of monthly base pay, overtime bonuses, attendance deductions, taxes/SSF, and net payable salary.

---

## 6. Roadmap & Extensibility Specifications

1. **Type-Specific Print Layouts:**
   - Tailored print formats (e.g. compact token/slip for stamps vs. detailed multi-part spec sheet for book production).
2. **Parametric Pricing Engine:**
   - Rule-based quotation calculations taking dynamic form fields (sheet size, GSM, quantity, finishing processes) as pricing inputs.
3. **Workflow SLAs & Roles:**
   - Per-step Service Level Agreements (lead time tracking) and role-based access control assigning specific operator roles to each department handoff step.
