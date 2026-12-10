-- 0019_storefront_seo.up.sql
-- Agrega la sección canónica 'seo' a zaven.storefront_settings para gestionar
-- los Metadatos para Buscadores (SEO) de la portada principal desde /admin/storefront.

SET search_path = zaven, pg_temp;

ALTER TABLE zaven.storefront_settings
    DROP CONSTRAINT IF EXISTS ck_storefront_settings_valid_section_key;

ALTER TABLE zaven.storefront_settings
    ADD CONSTRAINT ck_storefront_settings_valid_section_key CHECK (
        section_key IN (
            'branding',
            'seo',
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

INSERT INTO zaven.storefront_settings (
    section_key,
    draft_payload,
    published_payload,
    has_pending_draft,
    published_at,
    published_by,
    updated_by
)
VALUES (
    'seo',
    '{
        "title": "ZAVEN · Moda Urbana Ilustrada y Camisetas de Autor en Colombia",
        "description": "Descubre el drop inaugural de ZAVEN: camisetas de autor con ilustraciones exclusivas en serigrafía, algodón de 240g y confección ética en Colombia. Tiraje limitado."
    }'::jsonb,
    '{
        "title": "ZAVEN · Moda Urbana Ilustrada y Camisetas de Autor en Colombia",
        "description": "Descubre el drop inaugural de ZAVEN: camisetas de autor con ilustraciones exclusivas en serigrafía, algodón de 240g y confección ética en Colombia. Tiraje limitado."
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
)
ON CONFLICT (section_key) DO NOTHING;
