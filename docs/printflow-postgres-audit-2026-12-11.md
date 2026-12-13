# PrintFlow PostgreSQL audit

- Captured: 2026-12-11T06:58:34.030Z
- Database: `printflow` / PostgreSQL 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1) / schema `public`
- Inspection mode: read-only transaction; no database rows or schema were changed.
- Tables: 25; columns: 295; indexes: 82; foreign keys: 27; unique constraints: 19.
- Migration source files: 22; migration ledger rows: 25.

## Table inventory and record counts

| Table | Rows |
|---|---:|
| `public.accounts` | 6 |
| `public.companies` | 2 |
| `public.company_chalani_sequences` | 2 |
| `public.company_info` | 14 |
| `public.company_metadata` | 0 |
| `public.customers` | 7 |
| `public.departments` | 9 |
| `public.dispatch_orders` | 5 |
| `public.drafted_lists` | 41 |
| `public.employees` | 16 |
| `public.invoices` | 0 |
| `public.items` | 5 |
| `public.job_orders` | 22 |
| `public.journal_entries` | 0 |
| `public.measurement_units` | 5 |
| `public.migrations` | 25 |
| `public.module_permission` | 91 |
| `public.order_activities` | 276 |
| `public.order_edit_logs` | 15 |
| `public.order_types` | 4 |
| `public.production_machines` | 6 |
| `public.roles` | 7 |
| `public.setup_parameters` | 33 |
| `public.workflow_template_steps` | 13 |
| `public.workflow_templates` | 4 |

## Complete columns

### public.accounts

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `account_number`: character varying (`varchar`); NOT NULL
- `name_nepali`: character varying (`varchar`); NOT NULL
- `type`: character varying (`varchar`); NOT NULL
- `balance`: numeric; NOT NULL; default `0`
- `role_id`: uuid; nullable

### public.companies

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `name`: character varying (`varchar`); NOT NULL
- `name_en`: character varying (`varchar`); nullable
- `code`: character varying (`varchar`); nullable
- `pan`: character varying (`varchar`); nullable
- `vat`: character varying (`varchar`); nullable
- `address`: text; nullable
- `dispatch_from`: character varying (`varchar`); nullable
- `phone`: character varying (`varchar`); nullable
- `email`: character varying (`varchar`); nullable
- `website`: character varying (`varchar`); nullable
- `authorized_signatory_name`: character varying (`varchar`); nullable
- `dispatch_prefix`: character varying (`varchar`); NOT NULL; default `'DB-२०८१-'::character varying`
- `dispatch_suffix`: character varying (`varchar`); NOT NULL; default `''::character varying`
- `dispatch_sn_pad`: integer (`int4`); NOT NULL; default `3`
- `dispatch_terms`: text; nullable
- `is_default`: boolean (`bool`); NOT NULL; default `false`
- `is_active`: boolean (`bool`); NOT NULL; default `true`

### public.company_chalani_sequences

- `company_id`: uuid; NOT NULL
- `last_number`: integer (`int4`); NOT NULL; default `0`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`

### public.company_info

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `key`: character varying (`varchar`); NOT NULL
- `value`: text; nullable
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`

### public.company_metadata

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `company_id`: uuid; NOT NULL
- `key`: character varying (`varchar`); NOT NULL
- `value`: text; nullable

### public.customers

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `company_name`: character varying (`varchar`); nullable
- `contact_person`: character varying (`varchar`); NOT NULL
- `pan`: character varying (`varchar`); nullable
- `mobile`: character varying (`varchar`); nullable
- `email`: character varying (`varchar`); nullable
- `address`: text; nullable
- `account_code`: character varying (`varchar`); nullable

### public.departments

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `code`: character varying (`varchar`); NOT NULL
- `name_nepali`: character varying (`varchar`); NOT NULL
- `icon_key`: character varying (`varchar`); NOT NULL; default `'layers-3'::character varying`
- `head_user_id`: uuid; nullable
- `sort_order`: integer (`int4`); NOT NULL; default `0`
- `is_active`: boolean (`bool`); NOT NULL; default `true`
- `archived_at`: timestamp with time zone (`timestamptz`); nullable
- `color`: character varying (`varchar`); NOT NULL; default `'#0d9488'::character varying`

### public.dispatch_orders

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `order_id`: uuid; NOT NULL
- `dispatch_number`: character varying (`varchar`); NOT NULL
- `dispatch_date`: character varying (`varchar`); NOT NULL
- `created_by_user_id`: uuid; nullable
- `created_by_name`: character varying (`varchar`); NOT NULL
- `transport_mode`: character varying (`varchar`); nullable; default `'सडक (Road)'::character varying`
- `approx_distance`: character varying (`varchar`); nullable
- `transaction_type`: character varying (`varchar`); nullable; default `'सामान आपूर्ति (Supply)'::character varying`
- `document_details`: character varying (`varchar`); nullable
- `transport_id_name`: character varying (`varchar`); nullable
- `transport_doc_no`: character varying (`varchar`); nullable
- `vehicle_number`: character varying (`varchar`); nullable
- `driver_name`: character varying (`varchar`); nullable
- `driver_phone`: character varying (`varchar`); nullable
- `from_name`: character varying (`varchar`); nullable; default `'प्रिन्टफ्लो डिजिटल प्रेस'::character varying`
- `from_pan`: character varying (`varchar`); nullable; default `'६००००००००'::character varying`
- `from_address`: text; nullable; default `'काठमाडौं, नेपाल'::text`
- `from_dispatch_from`: character varying (`varchar`); nullable; default `'मुख्य शाखा'::character varying`
- `to_name`: character varying (`varchar`); NOT NULL
- `to_pan`: character varying (`varchar`); nullable
- `to_address`: text; nullable
- `to_ship_to`: text; nullable
- `items`: jsonb; NOT NULL; default `'[]'::jsonb`
- `total_quantity`: numeric; NOT NULL; default `0`
- `notes`: text; nullable
- `receiver_signature_name`: character varying (`varchar`); nullable
- `authorized_signature_name`: character varying (`varchar`); nullable
- `status`: character varying (`varchar`); nullable; default `'issued'::character varying`
- `company_id`: uuid; nullable
- `chalani_seq`: integer (`int4`); nullable

### public.drafted_lists

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `type`: character varying (`varchar`); NOT NULL
- `title`: character varying (`varchar`); NOT NULL
- `order_number`: character varying (`varchar`); nullable
- `detail`: jsonb; nullable
- `is_converted`: boolean (`bool`); NOT NULL; default `false`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `CURRENT_TIMESTAMP`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `CURRENT_TIMESTAMP`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable

### public.employees

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `employee_code`: character varying (`varchar`); NOT NULL
- `name_nepali`: character varying (`varchar`); NOT NULL
- `email`: character varying (`varchar`); nullable
- `phone`: character varying (`varchar`); NOT NULL
- `department_id`: uuid; nullable
- `designation_nepali`: character varying (`varchar`); NOT NULL
- `role`: character varying (`varchar`); NOT NULL; default `'design'::character varying`
- `password_hash`: character varying (`varchar`); nullable
- `joining_date`: character varying (`varchar`); nullable
- `is_active`: boolean (`bool`); NOT NULL; default `true`
- `username`: character varying (`varchar`); nullable
- `role_id`: uuid; nullable
- `account_code`: character varying (`varchar`); nullable

### public.invoices

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `invoice_number`: character varying (`varchar`); NOT NULL
- `customer_name`: character varying (`varchar`); NOT NULL
- `job_order_id`: character varying (`varchar`); nullable
- `subtotal`: numeric; NOT NULL; default `0`
- `vat_amount`: numeric; NOT NULL; default `0`
- `grand_total`: numeric; NOT NULL; default `0`
- `payment_status`: character varying (`varchar`); NOT NULL; default `'बाँकी'::character varying`

### public.items

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `sku`: character varying (`varchar`); NOT NULL
- `acc_code`: character varying (`varchar`); NOT NULL
- `title`: character varying (`varchar`); NOT NULL
- `detail`: text; nullable
- `category`: character varying (`varchar`); nullable
- `unit_price`: numeric; NOT NULL; default `0`
- `is_active`: boolean (`bool`); NOT NULL; default `true`

### public.job_orders

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `order_number`: character varying (`varchar`); NOT NULL
- `tracking_code`: character varying (`varchar`); NOT NULL
- `order_type_id`: uuid; nullable
- `workflow_template_id`: uuid; nullable
- `customer_id`: uuid; nullable
- `job_title`: character varying (`varchar`); NOT NULL
- `customer_name`: character varying (`varchar`); NOT NULL
- `phone`: character varying (`varchar`); nullable
- `paper_type`: character varying (`varchar`); NOT NULL
- `quantity`: integer (`int4`); NOT NULL; default `1`
- `stage`: character varying (`varchar`); NOT NULL; default `'नयाँ'::character varying`
- `current_department_code`: character varying (`varchar`); NOT NULL; default `'design'::character varying`
- `status`: character varying (`varchar`); NOT NULL; default `'open'::character varying`
- `priority`: character varying (`varchar`); NOT NULL; default `'standard'::character varying`
- `delivery_date`: character varying (`varchar`); nullable
- `production_items`: jsonb; nullable
- `extra_production_details`: jsonb; nullable
- `assigned_to_employee_id`: uuid; nullable
- `notes`: text; nullable
- `custom_workflow_stages`: jsonb; nullable
- `parent_order_id`: uuid; nullable
- `is_partial`: boolean (`bool`); NOT NULL; default `false`
- `batch_suffix`: character varying (`varchar`); nullable
- `assigned_to_name`: character varying (`varchar`); nullable
- `company_id`: uuid; nullable

### public.journal_entries

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `entry_number`: character varying (`varchar`); NOT NULL
- `date`: date; NOT NULL
- `description_nepali`: character varying (`varchar`); NOT NULL
- `debit_account_id`: character varying (`varchar`); NOT NULL
- `credit_account_id`: character varying (`varchar`); NOT NULL
- `amount`: numeric; NOT NULL; default `0`

### public.measurement_units

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `name_nepali`: character varying (`varchar`); NOT NULL
- `abbreviation`: character varying (`varchar`); NOT NULL
- `sort_order`: integer (`int4`); NOT NULL; default `0`
- `is_active`: boolean (`bool`); NOT NULL; default `true`

### public.migrations

- `id`: integer (`int4`); NOT NULL; default `nextval('migrations_id_seq'::regclass)`
- `timestamp`: bigint (`int8`); NOT NULL
- `name`: character varying (`varchar`); NOT NULL

### public.module_permission

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `role_id`: uuid; NOT NULL
- `module_key`: character varying (`varchar`); NOT NULL
- `permission_key`: character varying (`varchar`); NOT NULL
- `is_granted`: boolean (`bool`); NOT NULL; default `false`

### public.order_activities

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `order_id`: uuid; nullable
- `actor_user_id`: uuid; nullable
- `actor_name`: character varying (`varchar`); nullable
- `department`: character varying (`varchar`); nullable
- `activity_type`: character varying (`varchar`); NOT NULL
- `message`: text; NOT NULL
- `from_department`: character varying (`varchar`); nullable
- `to_department`: character varying (`varchar`); nullable
- `from_status`: character varying (`varchar`); nullable
- `to_status`: character varying (`varchar`); nullable
- `assigned_employee_id`: uuid; nullable

### public.order_edit_logs

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `order_id`: uuid; NOT NULL
- `edited_by_user_id`: uuid; nullable
- `editor_name`: character varying (`varchar`); nullable
- `changes`: jsonb; NOT NULL; default `'[]'::jsonb`
- `snapshot_before`: jsonb; nullable
- `snapshot_after`: jsonb; nullable
- `notes`: text; nullable

### public.order_types

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `code`: character varying (`varchar`); NOT NULL
- `name_nepali`: character varying (`varchar`); NOT NULL
- `nature`: character varying (`varchar`); NOT NULL
- `form_key`: character varying (`varchar`); NOT NULL; default `'print'::character varying`
- `form_schema`: jsonb; NOT NULL; default `'{}'::jsonb`
- `workflow_template_id`: uuid; nullable
- `is_active`: boolean (`bool`); NOT NULL; default `true`
- `is_default`: boolean (`bool`); NOT NULL; default `false`

### public.production_machines

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `name_nepali`: character varying (`varchar`); NOT NULL
- `model`: character varying (`varchar`); nullable
- `is_active`: boolean (`bool`); NOT NULL; default `true`
- `owner_name`: character varying (`varchar`); nullable
- `owner_id`: uuid; nullable

### public.roles

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `code`: character varying (`varchar`); NOT NULL
- `name_nepali`: character varying (`varchar`); NOT NULL
- `name_english`: character varying (`varchar`); NOT NULL
- `department`: character varying (`varchar`); NOT NULL; default `'सामान्य'::character varying`
- `description`: character varying (`varchar`); nullable
- `sort_order`: integer (`int4`); NOT NULL; default `0`
- `is_active`: boolean (`bool`); NOT NULL; default `true`
- `department_id`: uuid; nullable

### public.setup_parameters

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `group`: character varying (`varchar`); NOT NULL
- `unique_identifier`: character varying (`varchar`); NOT NULL
- `title`: character varying (`varchar`); NOT NULL
- `slug`: character varying (`varchar`); NOT NULL
- `orderby`: integer (`int4`); NOT NULL; default `0`
- `is_active`: boolean (`bool`); NOT NULL; default `true`
- `detail`: jsonb; nullable; default `'{}'::jsonb`

### public.workflow_template_steps

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `workflow_template_id`: uuid; NOT NULL
- `department_id`: uuid; NOT NULL
- `required_role`: character varying (`varchar`); NOT NULL; default `'admin'::character varying`
- `sort_order`: integer (`int4`); NOT NULL; default `10`

### public.workflow_templates

- `id`: uuid; NOT NULL; default `gen_random_uuid()`
- `created_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `updated_at`: timestamp with time zone (`timestamptz`); NOT NULL; default `now()`
- `deleted_at`: timestamp with time zone (`timestamptz`); nullable
- `code`: character varying (`varchar`); NOT NULL
- `name_nepali`: character varying (`varchar`); NOT NULL
- `description`: text; nullable
- `is_active`: boolean (`bool`); NOT NULL; default `true`
- `is_default`: boolean (`bool`); NOT NULL; default `false`

## Constraints and relationships

- `accounts.accounts_role_id_fkey` (FOREIGN KEY): `FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE SET NULL`
- `accounts.accounts_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `accounts.accounts_account_number_key` (UNIQUE): `UNIQUE (account_number)`
- `companies.companies_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `companies.companies_code_key` (UNIQUE): `UNIQUE (code)`
- `company_chalani_sequences.fk_company_chalani_company` (FOREIGN KEY): `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- `company_chalani_sequences.company_chalani_sequences_pkey` (PRIMARY KEY): `PRIMARY KEY (company_id)`
- `company_info.company_info_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `company_info.company_info_key_key` (UNIQUE): `UNIQUE (key)`
- `company_metadata.fk_company_metadata_company` (FOREIGN KEY): `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- `company_metadata.company_metadata_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `company_metadata.uq_company_metadata_company_key` (UNIQUE): `UNIQUE (company_id, key)`
- `customers.customers_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `departments.departments_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `departments.departments_code_key` (UNIQUE): `UNIQUE (code)`
- `dispatch_orders.fk_dispatch_orders_company` (FOREIGN KEY): `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL`
- `dispatch_orders.fk_dispatch_orders_employee` (FOREIGN KEY): `FOREIGN KEY (created_by_user_id) REFERENCES employees(id) ON DELETE SET NULL`
- `dispatch_orders.fk_dispatch_orders_order` (FOREIGN KEY): `FOREIGN KEY (order_id) REFERENCES job_orders(id) ON DELETE CASCADE`
- `dispatch_orders.dispatch_orders_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `drafted_lists.PK_2ffc5ad266743f044c5b3496313` (PRIMARY KEY): `PRIMARY KEY (id)`
- `employees.employees_department_id_fkey` (FOREIGN KEY): `FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL`
- `employees.employees_role_id_fkey` (FOREIGN KEY): `FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE SET NULL`
- `employees.employees_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `employees.employees_email_key` (UNIQUE): `UNIQUE (email)`
- `employees.employees_employee_code_key` (UNIQUE): `UNIQUE (employee_code)`
- `employees.employees_username_key` (UNIQUE): `UNIQUE (username)`
- `invoices.invoices_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `invoices.invoices_invoice_number_key` (UNIQUE): `UNIQUE (invoice_number)`
- `items.items_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `items.items_sku_key` (UNIQUE): `UNIQUE (sku)`
- `job_orders.fk_job_orders_company` (FOREIGN KEY): `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL`
- `job_orders.fk_job_orders_parent_order` (FOREIGN KEY): `FOREIGN KEY (parent_order_id) REFERENCES job_orders(id) ON DELETE RESTRICT`
- `job_orders.job_orders_assigned_to_employee_id_fkey` (FOREIGN KEY): `FOREIGN KEY (assigned_to_employee_id) REFERENCES employees(id) ON DELETE SET NULL`
- `job_orders.job_orders_customer_id_fkey` (FOREIGN KEY): `FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL`
- `job_orders.job_orders_order_type_id_fkey` (FOREIGN KEY): `FOREIGN KEY (order_type_id) REFERENCES order_types(id) ON DELETE SET NULL`
- `job_orders.job_orders_workflow_template_id_fkey` (FOREIGN KEY): `FOREIGN KEY (workflow_template_id) REFERENCES workflow_templates(id) ON DELETE SET NULL`
- `job_orders.job_orders_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `job_orders.job_orders_order_number_key` (UNIQUE): `UNIQUE (order_number)`
- `job_orders.job_orders_tracking_code_key` (UNIQUE): `UNIQUE (tracking_code)`
- `journal_entries.journal_entries_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `journal_entries.journal_entries_entry_number_key` (UNIQUE): `UNIQUE (entry_number)`
- `measurement_units.measurement_units_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `measurement_units.measurement_units_name_nepali_key` (UNIQUE): `UNIQUE (name_nepali)`
- `migrations.PK_8c82d7f526340ab734260ea46be` (PRIMARY KEY): `PRIMARY KEY (id)`
- `module_permission.module_permission_role_id_fkey` (FOREIGN KEY): `FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE`
- `module_permission.module_permission_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `module_permission.uq_role_permission` (UNIQUE): `UNIQUE (role_id, permission_key)`
- `order_activities.fk_order_activities_actor_employee` (FOREIGN KEY): `FOREIGN KEY (actor_user_id) REFERENCES employees(id) ON DELETE RESTRICT`
- `order_activities.fk_order_activities_assigned_employee` (FOREIGN KEY): `FOREIGN KEY (assigned_employee_id) REFERENCES employees(id) ON DELETE RESTRICT`
- `order_activities.fk_order_activities_department` (FOREIGN KEY): `FOREIGN KEY (department) REFERENCES departments(code) ON UPDATE CASCADE ON DELETE SET NULL`
- `order_activities.fk_order_activities_from_department` (FOREIGN KEY): `FOREIGN KEY (from_department) REFERENCES departments(code) ON UPDATE CASCADE ON DELETE SET NULL`
- `order_activities.fk_order_activities_to_department` (FOREIGN KEY): `FOREIGN KEY (to_department) REFERENCES departments(code) ON UPDATE CASCADE ON DELETE SET NULL`
- `order_activities.order_activities_order_id_fkey` (FOREIGN KEY): `FOREIGN KEY (order_id) REFERENCES job_orders(id) ON DELETE CASCADE`
- `order_activities.order_activities_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `order_edit_logs.fk_order_edit_logs_employee` (FOREIGN KEY): `FOREIGN KEY (edited_by_user_id) REFERENCES employees(id) ON DELETE SET NULL`
- `order_edit_logs.fk_order_edit_logs_order` (FOREIGN KEY): `FOREIGN KEY (order_id) REFERENCES job_orders(id) ON DELETE CASCADE`
- `order_edit_logs.order_edit_logs_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `order_types.order_types_workflow_template_id_fkey` (FOREIGN KEY): `FOREIGN KEY (workflow_template_id) REFERENCES workflow_templates(id) ON DELETE SET NULL`
- `order_types.order_types_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `order_types.order_types_code_key` (UNIQUE): `UNIQUE (code)`
- `production_machines.production_machines_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `production_machines.production_machines_name_nepali_key` (UNIQUE): `UNIQUE (name_nepali)`
- `roles.roles_department_id_fkey` (FOREIGN KEY): `FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL`
- `roles.roles_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `roles.roles_code_key` (UNIQUE): `UNIQUE (code)`
- `setup_parameters.setup_parameters_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `workflow_templates.workflow_templates_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`
- `workflow_templates.workflow_templates_code_key` (UNIQUE): `UNIQUE (code)`
- `workflow_template_steps.workflow_template_steps_department_id_fkey` (FOREIGN KEY): `FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT`
- `workflow_template_steps.workflow_template_steps_workflow_template_id_fkey` (FOREIGN KEY): `FOREIGN KEY (workflow_template_id) REFERENCES workflow_templates(id) ON DELETE CASCADE`
- `workflow_template_steps.workflow_template_steps_pkey` (PRIMARY KEY): `PRIMARY KEY (id)`

## Indexes (82)

- `public.accounts.accounts_account_number_key`: `CREATE UNIQUE INDEX accounts_account_number_key ON public.accounts USING btree (account_number)`
- `public.accounts.accounts_pkey`: `CREATE UNIQUE INDEX accounts_pkey ON public.accounts USING btree (id)`
- `public.companies.companies_code_key`: `CREATE UNIQUE INDEX companies_code_key ON public.companies USING btree (code)`
- `public.companies.companies_pkey`: `CREATE UNIQUE INDEX companies_pkey ON public.companies USING btree (id)`
- `public.companies.idx_companies_deleted_at`: `CREATE INDEX idx_companies_deleted_at ON public.companies USING btree (deleted_at)`
- `public.companies.idx_companies_name`: `CREATE INDEX idx_companies_name ON public.companies USING btree (name)`
- `public.company_chalani_sequences.company_chalani_sequences_pkey`: `CREATE UNIQUE INDEX company_chalani_sequences_pkey ON public.company_chalani_sequences USING btree (company_id)`
- `public.company_info.company_info_key_key`: `CREATE UNIQUE INDEX company_info_key_key ON public.company_info USING btree (key)`
- `public.company_info.company_info_pkey`: `CREATE UNIQUE INDEX company_info_pkey ON public.company_info USING btree (id)`
- `public.company_info.idx_company_info_key`: `CREATE INDEX idx_company_info_key ON public.company_info USING btree (key)`
- `public.company_metadata.company_metadata_pkey`: `CREATE UNIQUE INDEX company_metadata_pkey ON public.company_metadata USING btree (id)`
- `public.company_metadata.idx_company_metadata_company_id`: `CREATE INDEX idx_company_metadata_company_id ON public.company_metadata USING btree (company_id)`
- `public.company_metadata.uq_company_metadata_company_key`: `CREATE UNIQUE INDEX uq_company_metadata_company_key ON public.company_metadata USING btree (company_id, key)`
- `public.customers.IDX_customers_account_code`: `CREATE INDEX "IDX_customers_account_code" ON public.customers USING btree (account_code)`
- `public.customers.customers_pkey`: `CREATE UNIQUE INDEX customers_pkey ON public.customers USING btree (id)`
- `public.customers.idx_customers_company`: `CREATE INDEX idx_customers_company ON public.customers USING btree (company_name)`
- `public.customers.idx_customers_contact`: `CREATE INDEX idx_customers_contact ON public.customers USING btree (contact_person)`
- `public.customers.idx_customers_mobile`: `CREATE INDEX idx_customers_mobile ON public.customers USING btree (mobile)`
- `public.customers.idx_customers_pan`: `CREATE INDEX idx_customers_pan ON public.customers USING btree (pan)`
- `public.departments.departments_code_key`: `CREATE UNIQUE INDEX departments_code_key ON public.departments USING btree (code)`
- `public.departments.departments_pkey`: `CREATE UNIQUE INDEX departments_pkey ON public.departments USING btree (id)`
- `public.dispatch_orders.dispatch_orders_pkey`: `CREATE UNIQUE INDEX dispatch_orders_pkey ON public.dispatch_orders USING btree (id)`
- `public.dispatch_orders.idx_dispatch_orders_company_id`: `CREATE INDEX idx_dispatch_orders_company_id ON public.dispatch_orders USING btree (company_id)`
- `public.dispatch_orders.idx_dispatch_orders_created_at`: `CREATE INDEX idx_dispatch_orders_created_at ON public.dispatch_orders USING btree (created_at DESC)`
- `public.dispatch_orders.idx_dispatch_orders_deleted_at`: `CREATE INDEX idx_dispatch_orders_deleted_at ON public.dispatch_orders USING btree (deleted_at)`
- `public.dispatch_orders.idx_dispatch_orders_dispatch_number`: `CREATE INDEX idx_dispatch_orders_dispatch_number ON public.dispatch_orders USING btree (dispatch_number)`
- `public.dispatch_orders.idx_dispatch_orders_order_id`: `CREATE INDEX idx_dispatch_orders_order_id ON public.dispatch_orders USING btree (order_id)`
- `public.dispatch_orders.uq_dispatch_orders_company_number`: `CREATE UNIQUE INDEX uq_dispatch_orders_company_number ON public.dispatch_orders USING btree (company_id, dispatch_number) WHERE ((company_id IS NOT NULL) AND (deleted_at IS NULL))`
- `public.dispatch_orders.uq_dispatch_orders_legacy_number`: `CREATE UNIQUE INDEX uq_dispatch_orders_legacy_number ON public.dispatch_orders USING btree (dispatch_number) WHERE ((company_id IS NULL) AND (deleted_at IS NULL))`
- `public.drafted_lists.IDX_drafted_lists_title`: `CREATE INDEX "IDX_drafted_lists_title" ON public.drafted_lists USING btree (title)`
- `public.drafted_lists.IDX_drafted_lists_type`: `CREATE INDEX "IDX_drafted_lists_type" ON public.drafted_lists USING btree (type)`
- `public.drafted_lists.PK_2ffc5ad266743f044c5b3496313`: `CREATE UNIQUE INDEX "PK_2ffc5ad266743f044c5b3496313" ON public.drafted_lists USING btree (id)`
- `public.employees.employees_email_key`: `CREATE UNIQUE INDEX employees_email_key ON public.employees USING btree (email)`
- `public.employees.employees_employee_code_key`: `CREATE UNIQUE INDEX employees_employee_code_key ON public.employees USING btree (employee_code)`
- `public.employees.employees_pkey`: `CREATE UNIQUE INDEX employees_pkey ON public.employees USING btree (id)`
- `public.employees.employees_username_key`: `CREATE UNIQUE INDEX employees_username_key ON public.employees USING btree (username)`
- `public.invoices.invoices_invoice_number_key`: `CREATE UNIQUE INDEX invoices_invoice_number_key ON public.invoices USING btree (invoice_number)`
- `public.invoices.invoices_pkey`: `CREATE UNIQUE INDEX invoices_pkey ON public.invoices USING btree (id)`
- `public.items.idx_items_acc_code`: `CREATE INDEX idx_items_acc_code ON public.items USING btree (acc_code)`
- `public.items.idx_items_sku`: `CREATE INDEX idx_items_sku ON public.items USING btree (sku)`
- `public.items.idx_items_title`: `CREATE INDEX idx_items_title ON public.items USING btree (title)`
- `public.items.items_pkey`: `CREATE UNIQUE INDEX items_pkey ON public.items USING btree (id)`
- `public.items.items_sku_key`: `CREATE UNIQUE INDEX items_sku_key ON public.items USING btree (sku)`
- `public.job_orders.idx_job_orders_company_id`: `CREATE INDEX idx_job_orders_company_id ON public.job_orders USING btree (company_id)`
- `public.job_orders.idx_job_orders_dept_status`: `CREATE INDEX idx_job_orders_dept_status ON public.job_orders USING btree (current_department_code, status)`
- `public.job_orders.idx_job_orders_parent_order`: `CREATE INDEX idx_job_orders_parent_order ON public.job_orders USING btree (parent_order_id)`
- `public.job_orders.idx_job_orders_tracking`: `CREATE INDEX idx_job_orders_tracking ON public.job_orders USING btree (tracking_code)`
- `public.job_orders.job_orders_order_number_key`: `CREATE UNIQUE INDEX job_orders_order_number_key ON public.job_orders USING btree (order_number)`
- `public.job_orders.job_orders_pkey`: `CREATE UNIQUE INDEX job_orders_pkey ON public.job_orders USING btree (id)`
- `public.job_orders.job_orders_tracking_code_key`: `CREATE UNIQUE INDEX job_orders_tracking_code_key ON public.job_orders USING btree (tracking_code)`
- `public.job_orders.uq_job_orders_parent_batch_suffix`: `CREATE UNIQUE INDEX uq_job_orders_parent_batch_suffix ON public.job_orders USING btree (parent_order_id, batch_suffix) WHERE (parent_order_id IS NOT NULL)`
- `public.journal_entries.journal_entries_entry_number_key`: `CREATE UNIQUE INDEX journal_entries_entry_number_key ON public.journal_entries USING btree (entry_number)`
- `public.journal_entries.journal_entries_pkey`: `CREATE UNIQUE INDEX journal_entries_pkey ON public.journal_entries USING btree (id)`
- `public.measurement_units.measurement_units_name_nepali_key`: `CREATE UNIQUE INDEX measurement_units_name_nepali_key ON public.measurement_units USING btree (name_nepali)`
- `public.measurement_units.measurement_units_pkey`: `CREATE UNIQUE INDEX measurement_units_pkey ON public.measurement_units USING btree (id)`
- `public.migrations.PK_8c82d7f526340ab734260ea46be`: `CREATE UNIQUE INDEX "PK_8c82d7f526340ab734260ea46be" ON public.migrations USING btree (id)`
- `public.module_permission.idx_module_permission_module`: `CREATE INDEX idx_module_permission_module ON public.module_permission USING btree (module_key)`
- `public.module_permission.idx_module_permission_role`: `CREATE INDEX idx_module_permission_role ON public.module_permission USING btree (role_id)`
- `public.module_permission.module_permission_pkey`: `CREATE UNIQUE INDEX module_permission_pkey ON public.module_permission USING btree (id)`
- `public.module_permission.uq_role_permission`: `CREATE UNIQUE INDEX uq_role_permission ON public.module_permission USING btree (role_id, permission_key)`
- `public.order_activities.idx_order_activities_actor_employee`: `CREATE INDEX idx_order_activities_actor_employee ON public.order_activities USING btree (actor_user_id)`
- `public.order_activities.idx_order_activities_assigned_employee`: `CREATE INDEX idx_order_activities_assigned_employee ON public.order_activities USING btree (assigned_employee_id)`
- `public.order_activities.idx_order_activities_order`: `CREATE INDEX idx_order_activities_order ON public.order_activities USING btree (order_id, created_at)`
- `public.order_activities.idx_order_activities_type_created`: `CREATE INDEX idx_order_activities_type_created ON public.order_activities USING btree (activity_type, created_at)`
- `public.order_activities.order_activities_pkey`: `CREATE UNIQUE INDEX order_activities_pkey ON public.order_activities USING btree (id)`
- `public.order_edit_logs.idx_order_edit_logs_created_at`: `CREATE INDEX idx_order_edit_logs_created_at ON public.order_edit_logs USING btree (created_at DESC)`
- `public.order_edit_logs.idx_order_edit_logs_order_id`: `CREATE INDEX idx_order_edit_logs_order_id ON public.order_edit_logs USING btree (order_id)`
- `public.order_edit_logs.order_edit_logs_pkey`: `CREATE UNIQUE INDEX order_edit_logs_pkey ON public.order_edit_logs USING btree (id)`
- `public.order_types.order_types_code_key`: `CREATE UNIQUE INDEX order_types_code_key ON public.order_types USING btree (code)`
- `public.order_types.order_types_pkey`: `CREATE UNIQUE INDEX order_types_pkey ON public.order_types USING btree (id)`
- `public.production_machines.production_machines_name_nepali_key`: `CREATE UNIQUE INDEX production_machines_name_nepali_key ON public.production_machines USING btree (name_nepali)`
- `public.production_machines.production_machines_pkey`: `CREATE UNIQUE INDEX production_machines_pkey ON public.production_machines USING btree (id)`
- `public.roles.IDX_roles_department_id`: `CREATE INDEX "IDX_roles_department_id" ON public.roles USING btree (department_id)`
- `public.roles.roles_code_key`: `CREATE UNIQUE INDEX roles_code_key ON public.roles USING btree (code)`
- `public.roles.roles_pkey`: `CREATE UNIQUE INDEX roles_pkey ON public.roles USING btree (id)`
- `public.setup_parameters.idx_setup_param_group_slug`: `CREATE INDEX idx_setup_param_group_slug ON public.setup_parameters USING btree ("group", slug)`
- `public.setup_parameters.idx_setup_param_group_unique`: `CREATE UNIQUE INDEX idx_setup_param_group_unique ON public.setup_parameters USING btree ("group", unique_identifier)`
- `public.setup_parameters.setup_parameters_pkey`: `CREATE UNIQUE INDEX setup_parameters_pkey ON public.setup_parameters USING btree (id)`
- `public.workflow_template_steps.idx_template_steps_sort`: `CREATE INDEX idx_template_steps_sort ON public.workflow_template_steps USING btree (workflow_template_id, sort_order)`
- `public.workflow_template_steps.workflow_template_steps_pkey`: `CREATE UNIQUE INDEX workflow_template_steps_pkey ON public.workflow_template_steps USING btree (id)`
- `public.workflow_templates.workflow_templates_code_key`: `CREATE UNIQUE INDEX workflow_templates_code_key ON public.workflow_templates USING btree (code)`
- `public.workflow_templates.workflow_templates_pkey`: `CREATE UNIQUE INDEX workflow_templates_pkey ON public.workflow_templates USING btree (id)`

## Foreign-key integrity

- Orphan rows found: 0 across all declared foreign keys
- Foreign keys referencing `company_info`: 0

## Company tables and numbering

- `companies.id` is the primary key: PRIMARY KEY (id); both company UUIDs are distinct.
- Companies (PAN/VAT masked):
  - एम.एस. प्रिन्टिङ सोलुसन — `41475e4d-2da6-4255-917e-cac6a3127f21`; PAN 30****56; VAT 30****56; default=true; active=true; prefix=2083/084-; suffix=; pad=3
  - test — `5db7ecc7-fda6-4c52-832a-2f8e7a699804`; PAN ****; VAT —; default=false; active=true; prefix=DB-२०८१-; suffix=; pad=3
- `company_info` rows: 14; keys and comparison against active default company:
  - `address`: matches-default
  - `authorized_signatory_name`: matches-default
  - `company_name`: matches-default
  - `company_name_en`: matches-default
  - `dispatch_from`: matches-default
  - `dispatch_prefix`: matches-default
  - `dispatch_sn_pad`: matches-default
  - `dispatch_suffix`: matches-default
  - `dispatch_terms`: matches-default
  - `email`: matches-default
  - `pan`: matches-default
  - `phone`: matches-default
  - `vat`: matches-default
  - `website`: matches-default
- Custom keys without a destination company column: 0.
- Company metadata rows: 0; the company_info keys are all recognized company columns.
- Per-company sequence rows: `41475e4d-2da6-4255-917e-cac6a3127f21` → 8; `5db7ecc7-fda6-4c52-832a-2f8e7a699804` → 0. Global legacy sequence: last_value=8, is_called=true.
- Dispatch numbering constraints: `dispatch_orders_pkey`, `uq_dispatch_orders_company_number`, `uq_dispatch_orders_legacy_number`.

## Company/order/dispatch relationships

- `job_orders`: 0 rows linked to a company, 22 with NULL company_id
- `dispatch_orders`: 0 rows linked to a company, 5 with NULL company_id
- All 5 active historical dispatch rows have null company_id and null chalani_seq. Their source names/PANs do not consistently match the current company rows; no automatic historical remapping is safe.
- Order/customer/employee/order-type/workflow/dispatch foreign keys are listed above. No orphaned rows were found by checking every declared FK.

## Duplicate and migration-ledger checks

- Company duplicate candidates on normalized name + non-empty PAN: none.
- Active dispatch duplicate numbers under current company scope: none.
- Duplicate migration ledger records: `DepartmentHeadsAndJobOrderPricingCleanup1725790000000` (2 rows); `RestoreDepartmentColor1725800000000` (2 rows).
- Current migration ledger contains 25 rows for 22 checked-in TypeScript migrations. Duplicate entries are pre-existing and were not changed.

## Code dependencies discovered

- TypeORM entity registration: `apps/server/src/config/database.config.ts`; entity: `apps/server/src/modules/settings/company-info.entity.ts`.
- Settings service reads/writes legacy key-value records and uses them as preview fallback: `apps/server/src/modules/settings/settings.service.ts`.
- Dispatch creation reads legacy company values as fallback: `apps/server/src/modules/print-ops/print-ops.service.ts`.
- Settings API/client compatibility: `apps/server/src/modules/settings/settings.controller.ts`, `apps/server/src/modules/settings/settings.router.ts`, `apps/web/src/services/api.ts`, `apps/web/src/modules/setup/CompanyInfoTab.tsx`, and `apps/web/src/modules/print-ops/DispatchBillModal.tsx`.
- Historical migrations 172590/172591 create/use `company_info`; migration history must remain immutable.

## Backup

- Pre-cleanup custom-format PostgreSQL backup was produced and archive-listed successfully. The archive path, size and SHA-256 are recorded in its adjacent manifest under ignored `database-backups/`.

## Cleanup implementation and post-migration verification

- The company-information endpoint remains available for compatibility, but reads/writes now map to the active default row in `companies` and its `company_metadata` rows. Dispatch creation and preview no longer read `company_info`.
- Removed the active TypeORM `CompanyInfoEntity` registration and source file. Historical migrations remain unchanged.
- Added migration `1725920000000-RemoveCompanyInfoAfterCompanyMigration.ts`. It checks for incoming foreign keys, requires one active default company, copies missing standard values without overwriting non-empty conflicts, preserves custom keys in default-company metadata, and aborts on conflicting data before dropping the table.
- The repository's database initializer automatically runs pending migrations at startup. After the migration file was added, the read-only migration status showed it as applied; the database ledger confirms migration row 26. I did not run `migration:run` directly.
- Post-migration: `company_info` is absent; both original companies and UUIDs remain; `companies=2`, `company_chalani_sequences=2`, `job_orders=22`, `dispatch_orders=5`, and `company_metadata=0`. All other table row counts match the pre-migration inventory. The only expected ledger change is 25 to 26 migration rows.
- Company UUIDs remain `41475e4d-2da6-4255-917e-cac6a3127f21` (एम.एस. प्रिन्टिङ सोलुसन) and `5db7ecc7-fda6-4c52-832a-2f8e7a699804` (test). PAN/VAT and other company fields were not overwritten.
- Foreign keys remain at 27 and no incoming `company_info` foreign key existed. Order/dispatch company relationships remain null for 22 orders and 5 historical dispatches because their existing source names/PANs do not reliably identify either current company; no guess-based backfill was made.
- Company numbering counters remain 8 and 0. Read-only service checks returned next serials 9 and 1 respectively, with each preview carrying the correct company UUID. No dispatch record was created during verification.
- Pre-migration backup: `database-backups/printflow-pre-company-cleanup-20261211T065653Z.dump`, 121,294 bytes; archive listing verified with `pg_restore`; SHA-256 `b71e224c6e1b7a3050a3e365712909aa200805e2334aa3d60ef231831756dced`.

### Exact duplicate-content candidates

A read-only scan of all 24 remaining tables grouped rows after excluding only `id`, `created_at`, `updated_at`, and `deleted_at`. It found these identical-content candidates:

| Table | Identical-content groups | Excess rows |
|---|---:|---:|
| `drafted_lists` | 2 | 2 |
| `migrations` | 2 | 2 |
| `order_activities` | 22 | 103 |
| `order_edit_logs` | 1 | 2 |

These are candidates, not proof of erroneous duplication: repeated drafts and repeated activity/audit entries can be legitimate. No rows were deleted or merged. The migration-ledger duplicates are also documented above and were left intact.

### Post-migration row counts

| Table | Rows after migration |
|---|---:|
| `accounts` | 6 |
| `companies` | 2 |
| `company_chalani_sequences` | 2 |
| `company_info` | removed |
| `company_metadata` | 0 |
| `customers` | 7 |
| `departments` | 9 |
| `dispatch_orders` | 5 |
| `drafted_lists` | 41 |
| `employees` | 16 |
| `invoices` | 0 |
| `items` | 5 |
| `job_orders` | 22 |
| `journal_entries` | 0 |
| `measurement_units` | 5 |
| `migrations` | 26 |
| `module_permission` | 91 |
| `order_activities` | 276 |
| `order_edit_logs` | 15 |
| `order_types` | 4 |
| `production_machines` | 6 |
| `roles` | 7 |
| `setup_parameters` | 33 |
| `workflow_template_steps` | 13 |
| `workflow_templates` | 4 |
