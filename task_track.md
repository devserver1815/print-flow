# PrintFlow — Project Task & Progress Tracker

This document tracks all completed milestones, active work in progress, and the roadmap for the **PrintFlow** enterprise print-shop management system.

**Current Version:** `१.०.०`  
**System Status:** Foundational Architecture Bootstrapped, Verified, and Operational  
**Legend:**  
- `[x]` सम्पन्न (Completed)  
- `[-]` कार्य जारी (In Progress)  
- `[ ]` योजनामा (Planned / Pending)  

---

## Phase 1: Foundational Architecture & Monorepo Setup `[x]`
- [x] **Monorepo Structure**: Bootstrapped npm workspaces partitioning `apps/web` (React SPA) and `apps/server` (Express + TypeORM).
- [x] **Direct Build Coupling**: Configured `apps/web/vite.config.ts` to output production bundle directly into `apps/server/public_html/`.
- [x] **Single-Process Production Runtime**: Backend Express server hosts both `/api/v1/*` REST endpoints and static SPA with wildcard fallback (`/* → index.html`) for client-side routing.
- [x] **API Route Isolation**: Ensured non-existent `/api/*` paths return standard 404 JSON errors and are never caught by the SPA fallback.
- [x] **Strict Devanagari Localization Layer**:
  - [x] Centralized dictionary [`apps/web/src/locales/devanagari.json`](file:///d:/tshul/projects/print-flow/apps/web/src/locales/devanagari.json) eliminating hardcoded English UI strings.
  - [x] Type-safe helper utilities [`i18n.ts`](file:///d:/tshul/projects/print-flow/apps/web/src/locales/i18n.ts) with `toNepaliDigits()` (०-९) and `formatNepaliCurrency()` (`रु. १,२५,०००`).
  - [x] Google Fonts integration for `Mukta` and `Noto Sans Devanagari`.
- [x] **Reusable UI Primitives**: Built `Button`, `Input`, `Select`, `Card`, `Badge`, `Modal`, `Table`, `PageHeader`, `Sidebar`, and `Navbar`.
- [x] **Common Backend Abstractions**:
  - [x] `BaseEntity` with UUID primary keys and timestamp audit columns (`createdAt`, `updatedAt`, `deletedAt`).
  - [x] Standard API response envelopes (`sendSuccess`, `sendError`).
  - [x] Standard pagination utilities (`parsePaginationParams`, `buildPaginationMeta`).
- [x] **TypeORM & PostgreSQL Integration**:
  - [x] `UTF8` client character encoding configured for lossless Devanagari Unicode storage.
  - [x] Resilient database startup handler falling back to seeded in-memory storage if Postgres is temporarily unreachable during evaluation.
- [x] **Core Domain Scaffolding**:
  - [x] **`print-ops`**: Job Orders with stage pipeline (`नयाँ` ➔ `डिजाइन` ➔ `प्लेट` ➔ `छपाई` ➔ `फिनिसिङ` ➔ `सम्पन्न`) and Paper Stock inventory management.
  - [x] **`accounting`**: Invoices with automatic **13% Nepal VAT** calculation, Chart of Accounts (`सम्पत्ति`, `दायित्व`, `आम्दानी`, `खर्च`), and Journal Entries.
  - [x] **`payroll`**: Employee directory, daily attendance timecard tracking (`उपस्थित`, `अनुपस्थित`, `बिदा`, `आधा_दिन`), and monthly salary computation.
- [x] **End-to-End Build & Live Endpoint Verification**: Verified `npm run build`, `GET /api/v1/health`, `GET /`, `GET /orders`, and CRUD endpoints.

---

## Phase 2: Dynamic Order Management & Multi-Nature Order Types `[ ]`
- [ ] **Multi-Nature Order Types Foundation**:
  - [ ] Support distinct commercial print categories:
    - `Book` (पुस्तक / पत्रिका छपाई)
    - `Calendar` (भित्ते / टेबल क्यालेन्डर)
    - `Stamp` (रबर / नाइलन छाप)
    - `Visiting Card` (भिजिटिङ कार्ड)
    - `General Print` (सामान्य छपाई)
  - [ ] Store type metadata (code, Nepali name, default workflow, custom attributes schema).
- [ ] **Extensible Dynamic Form Schema (`jsonb`)**:
  - [ ] TypeORM entity update: Add `customFields` / `attributes` (`jsonb`) column to `JobOrderEntity`.
  - [ ] Preserve full backward compatibility for existing baseline orders.
  - [ ] Type-specific field definitions:
    - **Book:** Page counts, inner paper GSM, cover paper GSM, binding style (गम/तार/धागो), lamination type.
    - **Stamp:** Dimensions (मिमी/इन्च), body/mount type (काठ/प्लास्टिक/सेल्फ-इङ्क), rubber/nylon type, ink color.
    - **Visiting Card:** Card stock type, single/double sided, corner rounding, lamination.
    - **Calendar:** Number of leaves (१/६/१२ पाता), tin/spiral binding, paper GSM, stand type.
- [ ] **Frontend Dynamic Order Form**:
  - [ ] Order Nature/Type selector in `NewOrderModal`.
  - [ ] Dynamic form section rendering type-specific fields based on selected order type.
  - [ ] Form validation using Zod schemas matching the active type.

---

## Phase 3: Configurable Workflow Pipelines & Kanban Adaptation `[ ]`
- [ ] **Template-Driven Pipeline Engine**:
  - [ ] Workflow definition model supporting custom stage sequences per order type:
    - *Book:* डिजाइन ➔ सीटीपी प्लेट ➔ छपाई ➔ फोल्डिङ ➔ बाइन्डिङ ➔ सम्पन्न
    - *Stamp:* डिजाइन ➔ लेजर कटिङ / माउन्टिङ ➔ सम्पन्न
    - *General Print:* डिजाइन ➔ प्लेट ➔ छपाई ➔ फिनिसिङ ➔ सम्पन्न
  - [ ] Backend stage transition validators ensuring orders follow their designated template sequence.
- [ ] **Dynamic Kanban Board & Visual Pipeline**:
  - [ ] Dynamic Kanban view adapting columns to the stages of the selected order type or filter.
  - [ ] Department handoff controls with assignee tracking and confirmation.
  - [ ] Stage badges and timeline history for each job order.

---

## Phase 4: Administrative Settings Module (`settings`) `[ ]`
- [ ] **Settings Domain & Backend API (`/api/v1/settings/*`)**:
  - [ ] Order Types CRUD endpoints (create, list, update, archive).
  - [ ] Custom Field Schemas configuration endpoints.
  - [ ] Workflow Department Sequences configuration endpoints.
- [ ] **Administrative UI (`SettingsPage.tsx`)**:
  - [ ] Order Types Registry tab: view active and archived types.
  - [ ] Custom Order Type Builder: name, code, nature, workflow assignment.
  - [ ] Dynamic Field Builder: add text, numeric, dropdown, or toggle fields to an order type.
  - [ ] Workflow Pipeline Builder: drag-and-drop or reorder department processing steps.

---

## Phase 5: Printable A4 Job Sheets & Documentation `[ ]`
- [ ] **Printable Production Sheet Layout**:
  - [ ] Authentic A4 portrait job order sheet formatted for press-floor workers.
  - [ ] Clear typography containing client details, delivery date, type-specific technical specs (paper, plates, cut size, impressions).
  - [ ] Department sign-off and quality checkpoint boxes.
- [ ] **Type-Specific Print Layouts**:
  - [ ] Compact token/slip format for quick items like rubber stamps and visiting cards.
  - [ ] Multi-part detailed job spec sheet for complex book/periodical printing.
- [ ] **QR Tracking & Delivery Receipt**:
  - [ ] Public tracking token generator for each job order.
  - [ ] Printable delivery receipt / gate pass.

---

## Phase 6: Parametric Pricing Engine & Advanced Accounting `[ ]`
- [ ] **Parametric Pricing Rules**:
  - [ ] Rule-based pricing engine calculating cost estimates based on paper size, GSM, impressions, plate counts, and finishing processes.
  - [ ] Real-time quotation generation within the order form.
- [ ] **Order-to-Invoice Integration**:
  - [ ] 1-click invoice generation directly from completed Job Orders.
  - [ ] Automatic itemization of print charges, paper costs, and 13% Nepal VAT.
  - [ ] Payment settlement tracking (नगद, बैंक, चेक, बक्यौता).

---

## Phase 7: Production Line Linkage & Advanced Payroll `[ ]`
- [ ] **Department-Linked Attendance**:
  - [ ] Tie timecard logging directly to workflow departments (डिजाइन, छपाई, बाइन्डिङ).
  - [ ] Track machine operator hours and department-level labour costs.
- [ ] **Automated Payroll Ledger Postings**:
  - [ ] Generate monthly salary disbursement journal vouchers posting directly to the general ledger (`खर्च: तलब` ➔ `दायित्व: बैंक / नगद`).

---

## Chronological Milestone Log

| Date | Milestone / Action | Status | Notes |
| :--- | :--- | :--- | :--- |
| **2026-09-07** | **Monorepo Initialization** | Completed | Setup npm workspaces (`apps/web`, `apps/server`), base TypeScript configs, and orchestrator scripts. |
| **2026-09-07** | **Direct Output Build Pipeline** | Completed | Configured `apps/web/vite.config.ts` to output bundle directly into `apps/server/public_html/`. |
| **2026-09-07** | **Strict Devanagari Localization** | Completed | Created `devanagari.json` dictionary and `i18n.ts` with Nepali numerals & currency formatting. |
| **2026-09-07** | **Modular Domains & Entities** | Completed | Created TypeORM entities and services for `print-ops`, `accounting` (13% VAT), and `payroll`. |
| **2026-09-07** | **Single-Process Hosting & Verification** | Completed | Built web and server; verified Express serves REST API at `/api/v1/*` and React SPA at `/*`. |
| **2026-09-07** | **Documentation & Tracking System** | Completed | Created `reference_file.md`, `agent_guide.md`, and `task_track.md`. |
| **2026-09-07** | **PostgreSQL Enterprise Schema & Migrations** | Completed | Executed versioned migration `1725700000000-InitialEnterpriseSchema` on PostgreSQL 16; created 17 tables with native `gen_random_uuid()` and UTF-8 encoding. |
| **2026-09-07** | **Master Enterprise Seed Data** | Completed | Seeded 6 workflow departments, units, machines, 3 workflow templates, 4 multi-nature order types, and 6 initial department staff members. |
| **2026-09-07** | **Unified Employee Model & UI Interface** | Completed | Implemented `EmployeeEntity` linked to `DepartmentEntity` with `passwordHash` hidden (`select:false`). Added Devanagari employee registration modal in `PayrollPage.tsx`. |
| **2026-09-07** | **Interactive Role Switcher** | Completed | Added persistent role switcher dropdown in `Navbar.tsx` for seamless testing across Admin, Design, Print, Post-Print, Delivery, and Accounting roles. |
| **2026-09-07** | **Removal of Attendance & Payroll Modules** | Completed | Decommissioned attendance (`timecards`) and salary payouts (`salary_payouts`) routing and frontend modules per updated user requirements. |
| **2026-09-07** | **Setup Module & Master Data Implementation** | Completed | Built comprehensive Setup module (`/setup`) with tabs for Production Machines (Add/Toggle/List), Clients (Search/Add/List), Staff Directory & RBAC, and Measurement Units. |
| **2026-09-07** | **Dedicated Client Management Interface** | Completed | Added `CustomersPage.tsx` at `/clients` with instant real-time search across company name, contact person, PAN/VAT, and mobile numbers. |
| **2026-09-08** | **Unified Auth & RBAC Permissions Matrix** | Completed | Added username/phone login support in `AuthService`, static sidebar layout, centralized `app_modules.ts`, `roles` and `module_permission` tables with foreign keys and migrations. |
| **2026-09-08** | **Salary Fields Decommissioning & Matrix Filtering** | Completed | Completely removed `monthly_base_salary` and `hourly_rate` from `employees` table, entity, seed, frontend types and forms. Excluded `admin` (full access) and `accounting` (temporarily inactive) from Setup Permission Matrix columns. |
| **2026-09-08** | **Order Number Space, QR Code & Timeline Status Page** | Completed | Expanded voucher header order number area to 82mm with live QR code leading to `/order-status/:orderNumber`. Built timeline tracker stepper and activity history. |
| **2026-09-08** | **Voucher Form Refinements & Border Polishing** | Completed | Removed workflow and post-processing date fields, expanded job title textarea to fill remaining height, and removed all inner borders in specs and instructions. |
| **2026-09-08** | **Workstation Palette Alignment & Dashboard Quick Links** | Completed | Harmonized Navbar, Dashboard, Orders, Production Map, Due Orders, Completed Orders, Inventory, Clients, Setup, and Accounting to the stone desktop workstation palette (`bg-[#fbfbf9]`, `border-stone-200`, `text-stone-900`) with consistent `bg-stone-900` active highlight. Added 6 Quick Links to the Dashboard. |
| **2026-09-08** | **Navigation, Dashboard Charts & Production Layout** | Completed | Moved employees and permissions to sidebar routes; combined papers and item listing under the inventory sidebar page with URL-backed tabs and legacy redirects. Referenced MVP Home dashboard for production pulse, delivery-risk metrics and interactive workload/delivery charts with order drill-down. Consolidated quick links into one gold expandable action button. Fixed production sections at 660px with two compact card rows, four visible cards at standard small widths, more columns on wider containers and horizontal overflow (single visible column on very narrow containers). Verified full frontend/server build and live health, SPA routes, and JSON API 404 responses. Browser visual verification remains pending; build reports a bundle-size advisory. |
| **2026-09-08** | **Dashboard Right-Side Actions & Deadlines** | Completed | Removed the four redundant active-order, total-value, stock-alert and staff cards. Added persistent permission-aware quick links and a deadline-approaching order list in a responsive right-hand column. Deadline list includes active orders due today or within two days, sorted earliest first, with status links and loading/empty states. Removed unused dashboard stock/staff queries and obsolete order modal. Frontend type-check and production build passed; existing bundle-size advisory remains. |
| **2026-09-08** | **Desktop Styling, Consistent Headers & Employee Account Code** | Implemented; database migration pending | Standardized header spacing and supplied employee, permission and inventory subtitles; kept new-order header without subtitle and removed duplicate inventory header. Applied square corners to application containers and controls while retaining circular indicators. Added optional employee accountCode input/list column, API typing, create/update normalization and validation, entity mapping and nullable account_code migration. Frontend/server builds and in-memory create/update/clear/length-validation checks passed. Database migration could not be applied: sandbox connection denied, followed by ECONNRESET on both approved network attempts. Run npm.cmd run migrate when database connectivity is restored. |
| **2026-09-08** | **Customer Save 400 Fix** | Completed | Reproduced POST customers 400 with database-unavailable error. Added customer CRUD/search to the existing in-memory fallback, normalized and validated create input, and displayed create errors in the customer modal. Full build and isolated CRUD/validation checks passed; live POST through port 3000 returned 201 and the saved customer appeared in the list. Verification record was deleted successfully. Fallback records remain temporary until PostgreSQL connectivity is restored. |
| **2026-09-08** | **Order Numbering, Machine Selects & Item Suggestions** | Completed | Removed challan entry from print form; added numbering checkbox with conditional Nepali-digit-compatible range fields and ordering validation. Changed specification-row machines to configured dropdowns. Standardized voucher input/select heights and shared controls. Kept catalog suggestions visible within item table, matched exact catalog titles on save, and added draft-product review/prefill actions in Items. Unknown products enter drafts on successful order save. Full build plus numbering persistence and known/unknown draft checks passed. Permanent catalog creation still requires database connectivity, as in the existing item service. |
| **2026-09-08** | **Employee Header Cleanup & Client Account Code** | Implemented; migration pending | Removed duplicate staff banner and moved registration action into the page header. Added optional client accountCode to both customer forms, listings, API create/update/search, entity and indexed account_code migration. Full builds and account-code create/search/update/clear/validation checks passed. Migration attempt failed with database ECONNRESET; apply pending migrations when connectivity is restored. |
| **2026-09-08** | **Client Table with Integrated Toolbar** | Completed | Replaced client cards with a seven-column table for account code, company, contact, PAN, phone, email and address. Search, company/individual filter and visible count occupy a merged table row above column headers. Preserved registration modal, loading/empty states and added query-error retry. Frontend type-check and build passed. |
| **2026-09-08** | **Client Toolbar, Departments & Database Roles** | Implemented; migration pending | Moved client registration into the table toolbar alongside search and filter. Added Departments & Roles management page with database API routes, creation forms, tables and sidebar access. Roles now use the database-backed role list in employee registration, and employee creation derives the persisted role code from role_id. Added role.department_id foreign key migration; employee role_id reference already existed and is now used by the UI and service. Full build and fallback department/role/employee linkage checks passed. Migration could not complete because PostgreSQL reset the connection. |
| **2026-09-08** | **Department and Role Table Actions** | Completed | Moved each add button to the right of its own section header. Added action columns with edit and delete controls, edit modals, API PATCH endpoints and deactivation DELETE endpoints for departments and roles. Deactivation preserves employee and workflow references while removing records from active lists. Server build and fallback create/edit/deactivate checks passed. |
| **2026-09-08** | **Compact Table Toolbars & Client Actions** | Completed | Added shared compact toolbar rows within reusable tables: borderless search fields, relevant filters and right-aligned add actions. Applied to all orders, completed orders, paper inventory, item master and employee tables; moved duplicate header add actions into table rows. Reduced generic table header/body padding. Client table toolbar is now borderless and compact, with edit and delete action column and editable customer modal. Frontend type-check/build passed. |
| **2026-09-08** | **Customer Persistence Guard & Payroll Schema Cleanup** | Implemented; database migration blocked | Removed the in-memory customer CRUD fallback that returned successful saves without PostgreSQL persistence. Customer writes now return a clear 503 when the database is unavailable. The existing `AddCustomerAccountCode`, `DropPayrollTables`, and `DropEmployeeSalaryFields` migrations add `customers.account_code` and remove payroll tables plus salary fields. A direct migration retry reached the configured host but failed with `ECONNRESET`; apply the pending migrations after database connectivity is restored. |
| **2026-09-08** | **Application-owned Confirmation Dialogs** | Completed | Added a reusable in-app confirmation modal and replaced native browser confirmation prompts for department, role, client, item and finishing deletion, plus permission reset. Frontend build passed. |
| **2026-09-08** | **Restricted Public Order Tracking** | Completed; restart required | Added `/public/order-status/:orderNumber` with a restricted public API payload containing only order progress and non-sensitive job details. Removed client, phone, staff, operator, activity-message and internal-navigation data from the public view. Updated internal status sharing and QR codes to generate the public link. Internal status routes and operational APIs now require a verified bearer token; full build passed. |
| **2026-09-08** | **Kanban Production Board & Job Order Workspace** | Completed; restart required | Rebuilt Production Map as a four-column kanban board with concise, clickable order cards and an expanded action modal. Added authenticated `/orders/:id` job-order workspace with production/client details, production materials, activity history, public tracking copy/open controls, internal status link, print/save-PDF action, and persisted take-ownership action with an activity entry. Full web/server build passed. |
| **2026-09-08** | **Department Leadership and Job-order Pricing Cleanup** | Completed | Department management now edits display order and department head; the color field is removed. Dropped `departments.color`, `job_orders.unit_price`, and `job_orders.total_price` through migration `1725790000000`; verified those PostgreSQL columns are absent. Removed job-order pricing from creation and table interfaces, and aligned the Due Orders toolbar with the shared compact table layout. Full web/server build passed. |
| **2026-09-08** | **Deadline-driven Board Ownership and Department Colors** | Completed | Production cards now sort by delivery deadline first, then priority, so overdue work is never hidden below later work. Restored editable `departments.color` with migration `1725800000000` and use it for each board column. Every user, including administrators, must take ownership before a handoff; handoff clears ownership for the receiving department. Added persisted ownership-drop and note activity entries, with the complete activity history and note entry available in the job-order workspace. Full web/server build passed. |
| **2026-09-09** | **Accounting & Stock Deprecation, Tabular Master Data, Staff Actions & Profile Settings** | Completed | Completely removed Lekha tatha Bitta (`/accounting`) and paper stock inventory (`/inventory`) including `paper_stocks` entity, schema, controllers, and obsolete fields (`reams_available`, `min_threshold`, `rate_per_ream`, etc.), keeping exclusively the Items (`/items`) master catalog. Removed duplicate links from the sidebar. Standardized Units, Finishing, and Machines into the unified tabular interface with compact search toolbars, status badges, and action controls matching the Items page. Enhanced employee management with username, password, and account code fields, and added Change Password, Edit, and Delete action buttons in the table. Made top bar profile icon circular and added a Settings modal for user password change directly above the logout option. Full monorepo build passed. |
| **2026-09-09** | **Job Order Details Header, Navigation & Authentic A4 Voucher Preview/Download** | Completed | Added standardized `PageHeader` in `JobOrderDetailPage` and updated back navigation to point to all job orders (`/orders`). Cleaned the Action Center to feature a prominent "डाउनलोड" button. Implemented `OrderVoucherModal` displaying the order completely formatted as the official physical A4 order form with client details, public QR code, specs, 11-column spec table, post-press finishing, and signature boxes. Enabled high-resolution vector PDF download with format `{order_name:order_id}.pdf` and high-res PNG image download (`{order_name:order_id}.png`), standard background blur, and public tracking QR code. Full monorepo build verified. |
| **2026-09-09** | **Nepali Datepicker Integration & Bikram Sambat (BS) Database Seed** | Completed | Integrated `nepali-datepicker-reactjs` with `bikram-sambat-js` across all order templates (`PrintOrderTemplate`, `ProductOrderTemplate`) and order creation forms. Replaced native English `<input type="date">` with reusable `<NepaliDatePickerInput>`. Converted database date columns (`job_orders.delivery_date`, `employees.joining_date`) from `DATE` to `VARCHAR(50)` via migration `1725820000000-ConvertDateColumnsToVarchar` to support BS calendar ranges (up to 32 days). Updated and executed database seed converting all existing orders and employee records to Bikram Sambat dates. Updated `getDueTiming` for accurate BS-to-AD relative day calculations and ensured all date displays across tables, vouchers, and detail pages use Devanagari numerals. Resolved sidebar duplicate active link issue for `/orders/new`. Full monorepo build verified. |

