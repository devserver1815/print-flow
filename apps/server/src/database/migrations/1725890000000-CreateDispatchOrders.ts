import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDispatchOrders1725890000000 implements MigrationInterface {
  name = 'CreateDispatchOrders1725890000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Collision-free sequence for sequential dispatch numbers
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS "dispatch_order_number_seq" START WITH 1 INCREMENT BY 1;`);

    // 2. Dispatch orders table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dispatch_orders" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "order_id" UUID NOT NULL,
        "dispatch_number" VARCHAR(64) NOT NULL UNIQUE,
        "dispatch_date" VARCHAR(32) NOT NULL,
        "created_by_user_id" UUID,
        "created_by_name" VARCHAR(160) NOT NULL,
        "transport_mode" VARCHAR(64) DEFAULT 'सडक (Road)',
        "approx_distance" VARCHAR(64),
        "transaction_type" VARCHAR(64) DEFAULT 'सामान आपूर्ति (Supply)',
        "document_details" VARCHAR(120),
        "transport_id_name" VARCHAR(160),
        "transport_doc_no" VARCHAR(64),
        "vehicle_number" VARCHAR(64),
        "driver_name" VARCHAR(120),
        "driver_phone" VARCHAR(64),
        "from_name" VARCHAR(160) DEFAULT 'प्रिन्टफ्लो डिजिटल प्रेस',
        "from_pan" VARCHAR(64) DEFAULT '६००००००००',
        "from_address" TEXT DEFAULT 'काठमाडौं, नेपाल',
        "from_dispatch_from" VARCHAR(160) DEFAULT 'मुख्य शाखा',
        "to_name" VARCHAR(160) NOT NULL,
        "to_pan" VARCHAR(64),
        "to_address" TEXT,
        "to_ship_to" TEXT,
        "items" JSONB NOT NULL DEFAULT '[]'::jsonb,
        "total_quantity" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "notes" TEXT,
        "receiver_signature_name" VARCHAR(160),
        "authorized_signature_name" VARCHAR(160),
        "status" VARCHAR(32) DEFAULT 'issued',
        CONSTRAINT "fk_dispatch_orders_order"
          FOREIGN KEY ("order_id") REFERENCES "job_orders"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_dispatch_orders_employee"
          FOREIGN KEY ("created_by_user_id") REFERENCES "employees"("id") ON DELETE SET NULL
      )
    `);

    // 3. PostgreSQL indexes for query performance
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_dispatch_orders_order_id" ON "dispatch_orders"("order_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_dispatch_orders_dispatch_number" ON "dispatch_orders"("dispatch_number")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_dispatch_orders_created_at" ON "dispatch_orders"("created_at" DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_dispatch_orders_deleted_at" ON "dispatch_orders"("deleted_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "dispatch_orders"`);
    await queryRunner.query(`DROP SEQUENCE IF EXISTS "dispatch_order_number_seq"`);
  }
}
