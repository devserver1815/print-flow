import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveCompanyInfoAfterCompanyMigration1725920000000 implements MigrationInterface {
  name = 'RemoveCompanyInfoAfterCompanyMigration1725920000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      DECLARE
        default_company_id UUID;
        active_default_count INT;
        field_map RECORD;
        source_value TEXT;
        current_value TEXT;
        source_pad INT;
        metadata_row RECORD;
        existing_metadata RECORD;
      BEGIN
        IF to_regclass('public.company_info') IS NULL THEN
          RETURN;
        END IF;

        IF EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE contype = 'f' AND confrelid = 'public.company_info'::regclass
        ) THEN
          RAISE EXCEPTION 'company_info still has incoming foreign-key dependencies';
        END IF;

        SELECT COUNT(*) INTO active_default_count
        FROM public.companies
        WHERE is_default = true AND is_active = true AND deleted_at IS NULL;
        IF active_default_count <> 1 THEN
          RAISE EXCEPTION 'Expected exactly one active default company; found %', active_default_count;
        END IF;

        SELECT id INTO default_company_id
        FROM public.companies
        WHERE is_default = true AND is_active = true AND deleted_at IS NULL
        LIMIT 1;

        FOR field_map IN
          SELECT * FROM (VALUES
            ('company_name', 'name'),
            ('company_name_en', 'name_en'),
            ('address', 'address'),
            ('dispatch_from', 'dispatch_from'),
            ('pan', 'pan'),
            ('vat', 'vat'),
            ('phone', 'phone'),
            ('email', 'email'),
            ('website', 'website'),
            ('authorized_signatory_name', 'authorized_signatory_name'),
            ('dispatch_prefix', 'dispatch_prefix'),
            ('dispatch_suffix', 'dispatch_suffix'),
            ('dispatch_sn_pad', 'dispatch_sn_pad'),
            ('dispatch_terms', 'dispatch_terms')
          ) AS mapping(info_key, company_column)
        LOOP
          SELECT value INTO source_value
          FROM public.company_info
          WHERE key = field_map.info_key;
          IF NOT FOUND OR source_value IS NULL OR btrim(source_value) = '' THEN
            CONTINUE;
          END IF;

          IF field_map.info_key = 'dispatch_sn_pad' THEN
            IF source_value !~ '^[0-9]+$' THEN
              RAISE EXCEPTION 'Cannot safely migrate invalid dispatch_sn_pad value';
            END IF;
            source_pad := source_value::INT;
            EXECUTE format('SELECT %I::TEXT FROM public.companies WHERE id = $1', field_map.company_column)
              INTO current_value USING default_company_id;
            IF current_value IS NOT NULL AND btrim(current_value) <> '' AND current_value::INT <> source_pad THEN
              RAISE EXCEPTION 'company_info.dispatch_sn_pad conflicts with the default company';
            END IF;
            IF current_value IS NULL OR btrim(current_value) = '' THEN
              UPDATE public.companies SET dispatch_sn_pad = source_pad WHERE id = default_company_id;
            END IF;
          ELSE
            EXECUTE format('SELECT %I::TEXT FROM public.companies WHERE id = $1', field_map.company_column)
              INTO current_value USING default_company_id;
            IF current_value IS NOT NULL AND btrim(current_value) <> '' AND current_value IS DISTINCT FROM source_value THEN
              RAISE EXCEPTION 'company_info.% conflicts with the default company; refusing to drop source data', field_map.info_key;
            END IF;
            IF current_value IS NULL OR btrim(current_value) = '' THEN
              EXECUTE format('UPDATE public.companies SET %I = $1 WHERE id = $2', field_map.company_column)
                USING source_value, default_company_id;
            END IF;
          END IF;
        END LOOP;

        -- Preserve any future, non-standard keys as company-scoped metadata.
        FOR metadata_row IN
          SELECT key, value
          FROM public.company_info
          WHERE key NOT IN (
            'company_name', 'company_name_en', 'address', 'dispatch_from',
            'pan', 'vat', 'phone', 'email', 'website', 'authorized_signatory_name',
            'dispatch_prefix', 'dispatch_suffix', 'dispatch_sn_pad', 'dispatch_terms'
          )
        LOOP
          SELECT id, value, deleted_at INTO existing_metadata
          FROM public.company_metadata
          WHERE company_id = default_company_id AND key = metadata_row.key;
          IF FOUND THEN
            IF existing_metadata.value IS DISTINCT FROM metadata_row.value THEN
              RAISE EXCEPTION 'company_info custom key % conflicts with company_metadata; refusing to drop source data', metadata_row.key;
            END IF;
            IF existing_metadata.deleted_at IS NOT NULL THEN
              UPDATE public.company_metadata
              SET deleted_at = NULL
              WHERE id = existing_metadata.id;
            END IF;
          ELSE
            INSERT INTO public.company_metadata (company_id, key, value)
            VALUES (default_company_id, metadata_row.key, metadata_row.value);
          END IF;
        END LOOP;

        DROP TABLE public.company_info;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS public.company_info (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        key VARCHAR(100) NOT NULL UNIQUE,
        value TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await queryRunner.query(`
      INSERT INTO public.company_info (key, value)
      SELECT mapped.key, mapped.value
      FROM public.companies c
      CROSS JOIN LATERAL (VALUES
        ('company_name', c.name::TEXT),
        ('company_name_en', c.name_en::TEXT),
        ('address', c.address::TEXT),
        ('dispatch_from', c.dispatch_from::TEXT),
        ('pan', c.pan::TEXT),
        ('vat', c.vat::TEXT),
        ('phone', c.phone::TEXT),
        ('email', c.email::TEXT),
        ('website', c.website::TEXT),
        ('authorized_signatory_name', c.authorized_signatory_name::TEXT),
        ('dispatch_prefix', c.dispatch_prefix::TEXT),
        ('dispatch_suffix', c.dispatch_suffix::TEXT),
        ('dispatch_sn_pad', c.dispatch_sn_pad::TEXT),
        ('dispatch_terms', c.dispatch_terms::TEXT)
      ) AS mapped(key, value)
      WHERE c.is_default = true AND c.is_active = true AND c.deleted_at IS NULL
      ON CONFLICT (key) DO NOTHING;
    `);
    await queryRunner.query(`
      INSERT INTO public.company_info (key, value)
      SELECT metadata.key, metadata.value
      FROM public.company_metadata metadata
      JOIN public.companies c ON c.id = metadata.company_id
      WHERE c.is_default = true AND c.is_active = true AND c.deleted_at IS NULL
        AND metadata.deleted_at IS NULL
      ON CONFLICT (key) DO NOTHING;
    `);
  }
}
