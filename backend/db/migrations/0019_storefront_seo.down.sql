-- 0019_storefront_seo.down.sql
-- Reversión de la sección canónica 'seo' en zaven.storefront_settings.

SET search_path = zaven, pg_temp;

DELETE FROM zaven.storefront_settings
WHERE section_key = 'seo';

ALTER TABLE zaven.storefront_settings
    DROP CONSTRAINT IF EXISTS ck_storefront_settings_valid_section_key;

ALTER TABLE zaven.storefront_settings
    ADD CONSTRAINT ck_storefront_settings_valid_section_key CHECK (
        section_key IN (
            'branding',
            'hero',
            'tagline',
            'benefits',
            'how_it_works',
            'drop_gallery',
            'social_proof',
            'faq',
            'final_cta'
        )
    );
