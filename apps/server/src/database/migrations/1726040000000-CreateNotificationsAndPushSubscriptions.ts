import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotificationsAndPushSubscriptions1726040000000 implements MigrationInterface {
  name = 'CreateNotificationsAndPushSubscriptions1726040000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notifications" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "recipient_user_id" uuid NOT NULL,
        "actor_user_id" uuid,
        "order_id" uuid,
        "type" character varying(40) NOT NULL,
        "title" character varying(160) NOT NULL,
        "message" text NOT NULL,
        "action_url" character varying(255),
        "department_code" character varying(64),
        "is_read" boolean NOT NULL DEFAULT false,
        "read_at" TIMESTAMP WITH TIME ZONE,
        "metadata" jsonb,
        CONSTRAINT "PK_notifications_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notifications_recipient" FOREIGN KEY ("recipient_user_id")
          REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_notifications_actor" FOREIGN KEY ("actor_user_id")
          REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_notifications_order" FOREIGN KEY ("order_id")
          REFERENCES "job_orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notifications_recipient_read_created"
      ON "notifications" ("recipient_user_id", "is_read", "created_at" DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notifications_read_cleanup"
      ON "notifications" ("is_read", "read_at")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "push_subscriptions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "user_id" uuid NOT NULL,
        "endpoint" text NOT NULL,
        "p256dh" text NOT NULL,
        "auth" text NOT NULL,
        "user_agent" character varying(255),
        "is_active" boolean NOT NULL DEFAULT true,
        "last_used_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_push_subscriptions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_push_subscriptions_endpoint" UNIQUE ("endpoint"),
        CONSTRAINT "FK_push_subscriptions_user" FOREIGN KEY ("user_id")
          REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_push_subscriptions_user_id"
      ON "push_subscriptions" ("user_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_push_subscriptions_user_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "push_subscriptions"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notifications_read_cleanup"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notifications_recipient_read_created"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notifications"`);
  }
}
