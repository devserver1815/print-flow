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
