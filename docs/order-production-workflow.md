# Job Order Workflow and Audit Architecture

Last reviewed: 2026-09-10

This document describes the PostgreSQL-backed workflow implemented by PrintFlow. PostgreSQL is the source of truth for authentication, job state, workflow rules, and activity history.

## Flow

```mermaid
flowchart LR
  A[Create order] --> B[Server resolves active workflow]
  B --> C[First workflow department]
  C --> D{Claimed or assigned?}
  D -- No --> E[Employee claims or admin assigns]
  E --> F[Status open to started]
  D -- Yes --> G[Perform work and add notes]
  F --> G
  G --> H{Another configured step?}
  H -- Yes --> I[Server selects exact next step]
  I --> J[Clear assignment]
  J --> D
  H -- No --> K[Generate dispatch if required]
  K --> L[Complete order]
```

### Workflow selection

During order creation the API resolves the workflow in this order:

1. The submitted active `workflow_template_id`.
2. The selected order type's workflow template.
3. The active default workflow template.

The server loads `workflow_template_steps` ordered by `sort_order`, validates that every referenced department is active, sets the first department, and writes a `custom_workflow_stages` snapshot. Client-provided department ordering is not authoritative.

The production board displays active departments by `departments.sort_order`. Cards within a department are ordered by `delivery_date` ascending, followed by priority (`urgent`, `rush`, `standard`) when deadlines are equal.

### Assignment and status

- `PATCH /orders/:id/ownership` claims an unassigned task for the authenticated employee.
- `PATCH /orders/:id/assignment` assigns an active employee and is restricted to the `admin` role code.
- Claim and assignment validate the current workflow step's `required_role`.
- The first claim or assignment changes `job_orders.status` from `open` to `started`.
- The assignment, status transition, and activity insert use one PostgreSQL transaction.
- `DELETE /orders/:id/ownership` clears the assignment. Only the holder or an administrator can do this.

### Handoff and completion

`PATCH /orders/:id/department` accepts no destination. A request containing `departmentCode` is rejected. Inside a row-locked transaction, the server:

1. Loads the order's `workflow_template_id`.
2. Queries `workflow_template_steps` by `sort_order`.
3. Finds the order's current department.
4. Verifies assignment, actor ownership/administrator access, and the step's required role.
5. Selects only the immediately following step.
6. Updates the order, inserts its activity, and commits both together.

If no following step exists, the same endpoint sets `status = completed`, sets the display stage to `सम्पन्न`, retains the final valid department code, clears the assignment, and writes `order_completed`.

At the final step, `POST /orders/:id/dispatch` records `dispatch_generated`. This records the operation but does not yet create a numbered dispatch-document entity.

## Transaction guarantee

Every application path that changes a `job_orders` row uses `AppDataSource.transaction`. Claim, assignment, release, handoff, completion, and startup date normalization also lock the affected order row. The state save and `order_activities` insert occur through the same transaction manager.

If the activity insert fails, PostgreSQL rolls back the order change. Concurrent claim and handoff requests serialize through pessimistic row locks.

Order creation, its `order_created` activity, and any drafted customer/product rows are also one transaction.

## Activity events

Activities are read in `created_at ASC` order on the status and job-detail pages.

| `activity_type` | Trigger | Structured references |
|---|---|---|
| `order_created` | Order transaction commits | actor, order, initial department |
| `ownership_taken` | Employee claims task | actor and assigned employee |
| `task_assigned` | Administrator assigns task | administrator actor and assigned employee |
| `ownership_dropped` | Holder releases or admin removes task | actor and previous assigned employee |
| `department_moved` | Server moves to exact next step | actor, assigned employee, source and destination departments |
| `order_completed` | Final workflow step completes | actor, assigned employee and final department |
| `note_added` | Internal note saved | actor, assigned employee and current department |
| `dispatch_generated` | Dispatch action used at final step | actor, assigned employee and current department |
| `pdf_downloaded` | Authenticated PDF save finishes | actor, assigned employee and current department |
| `public_link_viewed` | Public tracking lookup resolves | order and department; anonymous actor |
| `auth_failed` | Authentication fails | nullable order; employee actor when the account can be identified |
| `order_data_normalized` | Startup conversion changes order dates | order and current department |
| `status_changed` | Historical legacy event | retained for existing history; direct stage mutation is disabled |

Internal reads, copying a link without opening it, PNG downloads, and browser print actions are not activity events.

## Authorization boundary

All `/api/v1/print-ops/*` routes require a verified bearer token. The only guest order endpoint is:

```text
GET /api/v1/public/order-status/:orderNumber
```

It logs `public_link_viewed` and returns only order number, title, paper summary, quantity, current stage/status, deadline, creation date, public workflow stage names/codes, and a reduced production timeline. It excludes customers, phone numbers, assignees, actors, internal notes, tracking codes, and internal links.

Authentication reloads the employee and active database role from PostgreSQL. Failed login attempts insert `auth_failed`; no password or supplied password value is stored.

## Database tables

Most entities share `id uuid`, `created_at timestamptz`, `updated_at timestamptz`, and nullable `deleted_at timestamptz`.

### `job_orders`

| Column | Type | Constraint/purpose |
|---|---|---|
| `order_number` | `varchar(100)` | Unique human identifier; partial children append `-P1`, `-P2`, and so on |
| `tracking_code` | `varchar(100)` | Unique private identifier with the same child suffix |
| `parent_order_id` | `uuid` | Nullable self-FK to `job_orders.id`, `ON DELETE RESTRICT` |
| `is_partial` | `boolean` | Identifies a child batch; defaults to `false` |
| `batch_suffix` | `varchar(20)` | Nullable suffix unique within a parent, such as `-P1` |
| `order_type_id` | `uuid` | Nullable FK to `order_types.id`, `ON DELETE SET NULL` |
| `workflow_template_id` | `uuid` | Nullable FK to `workflow_templates.id`, `ON DELETE SET NULL`; required by the service for new workflows |
| `customer_id` | `uuid` | Nullable FK to `customers.id`, `ON DELETE SET NULL` |
| `job_title` | `varchar(255)` | Work title |
| `customer_name` | `varchar(255)` | Customer-name snapshot |
| `phone` | `varchar(50)` | Contact snapshot |
| `paper_type` | `varchar(100)` | Material summary |
| `quantity` | `integer` | Quantity, default `1` |
| `stage` | `varchar(50)` | Dynamic display-stage name |
| `current_department_code` | `varchar(64)` | Current workflow department code |
| `status` | `varchar(50)` | `open`, `started`, or `completed` |
| `priority` | `varchar(50)` | `standard`, `rush`, or `urgent` |
| `delivery_date` | `varchar(50)` | Bikram Sambat deadline |
| `production_items` | `jsonb` | Line items/specifications |
| `extra_production_details` | `jsonb` | Form-specific production data |
| `assigned_to_employee_id` | `uuid` | Nullable FK to `employees.id`, `ON DELETE SET NULL` |
| `custom_workflow_stages` | `jsonb` | Creation-time workflow snapshot |
| `notes` | `text` | Order instructions |

`unit_price` and `total_price` are absent from the current schema.

### `order_activities`

| Column | Type | Constraint/purpose |
|---|---|---|
| `order_id` | `uuid` | Nullable FK to `job_orders.id`, `ON DELETE CASCADE`; null only for global events such as `auth_failed` |
| `actor_user_id` | `uuid` | Nullable FK to `employees.id`, `ON DELETE RESTRICT` |
| `assigned_employee_id` | `uuid` | Nullable FK to `employees.id`, `ON DELETE RESTRICT` |
| `actor_name` | `varchar(160)` | Readable actor snapshot |
| `department` | `varchar(64)` | Nullable FK to `departments.code`, `ON UPDATE CASCADE`, `ON DELETE SET NULL` |
| `activity_type` | `varchar(60)` | Stable event key |
| `message` | `text` | Human-readable event or note |
| `from_department` | `varchar(64)` | Nullable FK to `departments.code` |
| `to_department` | `varchar(64)` | Nullable FK to `departments.code` |
| `from_status` | `varchar(50)` | Previous order status |
| `to_status` | `varchar(50)` | Resulting order status |

Indexes cover `(order_id, created_at)`, `actor_user_id`, `assigned_employee_id`, and `(activity_type, created_at)`.

### `workflow_templates`

Fields: `code`, `name_nepali`, `description`, `is_active`, and `is_default`.

### `workflow_template_steps`

Fields: `workflow_template_id` (cascade FK), `department_id` (restrict FK), `required_role`, and `sort_order`. `(workflow_template_id, sort_order)` is indexed.

### `departments`

Fields: `code` (unique), `name_nepali`, `icon_key`, `color`, `head_user_id`, `sort_order`, `is_active`, and `archived_at`. The activity department foreign keys reference the unique `code` column.

### `employees`

Workflow fields: `employee_code`, `name_nepali`, `username`, `email`, `phone`, `department_id`, `designation_nepali`, legacy `role`, `role_id`, `password_hash`, and `is_active`. Actor, assignee, and current order ownership foreign keys reference `employees.id`. Employee removal is a soft delete, preserving historical audit identities.

### `roles` and `module_permission`

`roles` contains dynamic role identity, department link, ordering, and active state. `module_permission` contains `role_id`, `module_key`, `permission_key`, and `is_granted`, with a unique `(role_id, permission_key)` pair.

### `order_types` and `customers`

`order_types` contains the form configuration and nullable workflow-template FK. `customers` contains account code, company/contact identity, PAN, mobile, email, and address.

### `drafted_lists`

Fields: `type`, `title`, `order_number`, `detail jsonb`, `is_converted`, and nullable `deleted_at timestamptz`. Migration `1725850000000` adds `deleted_at`, aligning the physical table with the TypeORM soft-delete contract.

## API write map

| Route | State effect | Activity |
|---|---|---|
| `POST /api/v1/print-ops/orders` | Insert order and optional drafts | `order_created` |
| `PATCH /api/v1/print-ops/orders/:id/ownership` | Assign caller; set `started` when previously open | `ownership_taken` |
| `PATCH /api/v1/print-ops/orders/:id/assignment` | Assign employee; set `started` when previously open | `task_assigned` |
| `DELETE /api/v1/print-ops/orders/:id/ownership` | Clear assignment | `ownership_dropped` |
| `PATCH /api/v1/print-ops/orders/:id/department` | Derive next step or complete; clear assignment | `department_moved` or `order_completed` |
| `POST /api/v1/print-ops/orders/:id/partial-advance` | Keep the locked master in place and create an unassigned child in the next persisted workflow step | Parent: `partial_dispatched`; child: `partial_received` |
| `POST /api/v1/print-ops/orders/:id/activities` | Add internal note | `note_added` |
| `POST /api/v1/print-ops/orders/:id/dispatch` | Record dispatch generation | `dispatch_generated` |
| `POST /api/v1/print-ops/orders/:id/events/pdf-downloaded` | Record PDF download | `pdf_downloaded` |
| `GET /api/v1/public/order-status/:orderNumber` | Record public view | `public_link_viewed` |
| failed `POST /api/v1/auth/login` | Record failed authentication | `auth_failed` |

The audit schema upgrade is implemented by `1725850000000-StrengthenOrderAuditIntegrity.ts`; partial batches are added by `1725860000000-AddPartialOrderBatches.ts`. A reviewable manual PostgreSQL equivalent is available at the repository root as `printflow.sql`.

## Partial completion transaction

Partial completion accepts required `remarks` and optional `partial_quantity`. The server locks the source order with `FOR UPDATE`, validates that it is claimed and has a next template step, then allocates the next suffix while the lock is held. It inserts the child and both activity rows through one TypeORM `QueryRunner`. The child starts in the next department with no assignee, while the master remains assigned in its existing department. Any failed insert rolls back the child and both audit writes.

The partial quantity becomes the child batch quantity. It does not reduce or overwrite the master order quantity, which remains the original production total. The unique order number, tracking code, and `(parent_order_id, batch_suffix)` indexes provide a final database-level concurrency safeguard.

## Known boundary

The browser's local PDF save cannot join a PostgreSQL transaction. The UI records `pdf_downloaded` immediately after the PDF library completes its save call. Administrator authorization still relies on the stable `admin` role code, and dispatch currently records an event without creating a numbered dispatch document.
