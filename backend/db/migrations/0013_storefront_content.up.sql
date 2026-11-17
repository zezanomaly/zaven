-- 0013_storefront_content.up.sql
-- Creación de tabla y vista segura para gestión de contenido del Storefront (CMS)
-- Conforme a la Constitución ZAVEN (Art. I, IV y V)

SET search_path = zaven, pg_temp;

CREATE TABLE IF NOT EXISTS zaven.storefront_settings (
    section_key text PRIMARY KEY,
    draft_payload jsonb NOT NULL,
    published_payload jsonb NOT NULL,
    has_pending_draft boolean NOT NULL DEFAULT false,
    revision_id uuid NOT NULL DEFAULT gen_random_uuid(),
    published_at timestamptz,
    published_by text,
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_by text NOT NULL DEFAULT 'system',

    CONSTRAINT ck_storefront_settings_valid_section_key CHECK (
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
    ),
    CONSTRAINT ck_storefront_settings_json_objects CHECK (
        jsonb_typeof(draft_payload) = 'object' AND
        jsonb_typeof(published_payload) = 'object'
    )
);

COMMENT ON TABLE zaven.storefront_settings IS 'Configuración centralizada y contenido dinámico de la página de inicio del Storefront ZAVEN.';
COMMENT ON COLUMN zaven.storefront_settings.section_key IS 'Identificador canónico de la sección del inicio o componente estructural.';
COMMENT ON COLUMN zaven.storefront_settings.draft_payload IS 'Contenido en estado de borrador editable por operadores.';
COMMENT ON COLUMN zaven.storefront_settings.published_payload IS 'Contenido publicado activo consumido por el Storefront público.';
COMMENT ON COLUMN zaven.storefront_settings.has_pending_draft IS 'Bandera de conveniencia que indica si el borrador difiere de la versión publicada.';
COMMENT ON COLUMN zaven.storefront_settings.revision_id IS 'Identificador único de versión para control de concurrencia optimista.';
COMMENT ON COLUMN zaven.storefront_settings.published_at IS 'Marca de tiempo UTC de la última publicación efectiva.';
COMMENT ON COLUMN zaven.storefront_settings.published_by IS 'Identificador de auditoría del operador que publicó la versión activa.';
COMMENT ON COLUMN zaven.storefront_settings.updated_at IS 'Marca de tiempo UTC de la última modificación en borrador o publicación.';
COMMENT ON COLUMN zaven.storefront_settings.updated_by IS 'Identificador de auditoría del último operador que modificó la fila.';

-- Índice para optimizar búsquedas de borradores pendientes
CREATE INDEX IF NOT EXISTS ix_storefront_settings_pending
    ON zaven.storefront_settings (section_key)
    WHERE has_pending_draft = true;

-- Disparador de auditoría inmutable obligatorio (Principio I y V de la Constitución)
DROP TRIGGER IF EXISTS trg_storefront_settings_audit ON zaven.storefront_settings;
CREATE TRIGGER trg_storefront_settings_audit
    AFTER INSERT OR UPDATE OR DELETE ON zaven.storefront_settings
    FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('section_key');

-- Vista de Barrera de Seguridad Pública (security_barrier = true)
CREATE OR REPLACE VIEW zaven.v_public_storefront_settings
WITH (security_barrier = true) AS
SELECT
    section_key,
    published_payload AS content,
    updated_at
FROM zaven.storefront_settings;

COMMENT ON VIEW zaven.v_public_storefront_settings IS 'Vista pública segura de sólo lectura para el Storefront, exponiendo exclusivamente contenido publicado.';

-- Permisos según Principio V de la Constitución
REVOKE ALL ON zaven.storefront_settings FROM PUBLIC;
REVOKE ALL ON zaven.v_public_storefront_settings FROM PUBLIC;

GRANT SELECT, INSERT, UPDATE, DELETE ON zaven.storefront_settings TO zaven_admin;
GRANT SELECT ON zaven.v_public_storefront_settings TO zaven_web;
GRANT SELECT ON zaven.v_public_storefront_settings TO zaven_admin;

-- ============================================================================
-- Semillas institucionales por defecto (Valores iniciales publicados)
-- ============================================================================

INSERT INTO zaven.storefront_settings (section_key, draft_payload, published_payload, has_pending_draft, published_at, published_by, updated_by)
VALUES
(
    'branding',
    '{
        "header_logo_dark": {"public_url": "/assets/isologo-negativo.svg", "alt_text": "ZAVEN - Ideas en movimiento"},
        "header_logo_light": {"public_url": "/assets/isologo-positivo.svg", "alt_text": "ZAVEN - Ideas en movimiento"},
        "floating_logo_dark": {"public_url": "/assets/isologo-negativo.svg", "alt_text": "ZAVEN"},
        "floating_logo_light": {"public_url": "/assets/isologo-positivo.svg", "alt_text": "ZAVEN"},
        "footer_logo_dark": {"public_url": "/assets/isologo-negativo.svg", "alt_text": "ZAVEN"},
        "footer_logo_light": {"public_url": "/assets/isologo-positivo.svg", "alt_text": "ZAVEN"}
    }'::jsonb,
    '{
        "header_logo_dark": {"public_url": "/assets/isologo-negativo.svg", "alt_text": "ZAVEN - Ideas en movimiento"},
        "header_logo_light": {"public_url": "/assets/isologo-positivo.svg", "alt_text": "ZAVEN - Ideas en movimiento"},
        "floating_logo_dark": {"public_url": "/assets/isologo-negativo.svg", "alt_text": "ZAVEN"},
        "floating_logo_light": {"public_url": "/assets/isologo-positivo.svg", "alt_text": "ZAVEN"},
        "footer_logo_dark": {"public_url": "/assets/isologo-negativo.svg", "alt_text": "ZAVEN"},
        "footer_logo_light": {"public_url": "/assets/isologo-positivo.svg", "alt_text": "ZAVEN"}
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
),
(
    'hero',
    '{
        "badge": "Drop Inaugural · Edición Limitada",
        "title": "Viste arte gráfico de autor sin uniformarte",
        "lead": "Prendas de corte exclusivo en algodón de alto gramaje con ilustraciones originales en serigrafía. Confeccionadas éticamente en Colombia en tirajes estrictamente limitados.",
        "cta_text": "EXPLORAR PIEZAS",
        "cta_destination": "#drop-activo",
        "proof_strip_text": "100 unidades numeradas por referencia",
        "cover_image": {
            "public_url": "/assets/prototipo_zaven.jpeg",
            "alt_text": "Camiseta de autor ZAVEN con ilustración exclusiva en serigrafía",
            "aspect_ratio": "4/5"
        }
    }'::jsonb,
    '{
        "badge": "Drop Inaugural · Edición Limitada",
        "title": "Viste arte gráfico de autor sin uniformarte",
        "lead": "Prendas de corte exclusivo en algodón de alto gramaje con ilustraciones originales en serigrafía. Confeccionadas éticamente en Colombia en tirajes estrictamente limitados.",
        "cta_text": "EXPLORAR PIEZAS",
        "cta_destination": "#drop-activo",
        "proof_strip_text": "100 unidades numeradas por referencia",
        "cover_image": {
            "public_url": "/assets/prototipo_zaven.jpeg",
            "alt_text": "Camiseta de autor ZAVEN con ilustración exclusiva en serigrafía",
            "aspect_ratio": "4/5"
        }
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
),
(
    'tagline',
    '{
        "label": "Manifiesto de postura",
        "quote": "Cada prenda es un lienzo de postura y libertad gráfica. Rechazamos la producción en serie para crear piezas que desafían la uniformidad."
    }'::jsonb,
    '{
        "label": "Manifiesto de postura",
        "quote": "Cada prenda es un lienzo de postura y libertad gráfica. Rechazamos la producción en serie para crear piezas que desafían la uniformidad."
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
),
(
    'benefits',
    '{
        "badge": "Propuesta de autor",
        "title": "Diseñado con intención, confeccionado con rigor",
        "subtitle": "Cada detalle responde a un estándar textil estricto concebido para perdurar más allá de las temporadas efímeras.",
        "items": [
            {
                "id": "benefit-1",
                "title": "Identidad irrepetible",
                "description": "Lleva una obra gráfica contemporánea estampada a mano en lugar de prendas genéricas de producción masiva.",
                "icon_svg": null
            },
            {
                "id": "benefit-2",
                "title": "Estructura que perdura",
                "description": "Tejido en algodón peinado de 240 g/m² que preserva su silueta estructurada y firmeza lavado tras lavado.",
                "icon_svg": null
            },
            {
                "id": "benefit-3",
                "title": "Trazabilidad y confección justa",
                "description": "Producción ética local en Colombia que remunera con justicia a talleres artesanales sin intermediarios opacos.",
                "icon_svg": null
            },
            {
                "id": "benefit-4",
                "title": "Compra humana y asistida",
                "description": "Atención directa vía WhatsApp con asesores reales para coordinar entalle, reservas y despachos sin fricción.",
                "icon_svg": null
            }
        ]
    }'::jsonb,
    '{
        "badge": "Propuesta de autor",
        "title": "Diseñado con intención, confeccionado con rigor",
        "subtitle": "Cada detalle responde a un estándar textil estricto concebido para perdurar más allá de las temporadas efímeras.",
        "items": [
            {
                "id": "benefit-1",
                "title": "Identidad irrepetible",
                "description": "Lleva una obra gráfica contemporánea estampada a mano en lugar de prendas genéricas de producción masiva.",
                "icon_svg": null
            },
            {
                "id": "benefit-2",
                "title": "Estructura que perdura",
                "description": "Tejido en algodón peinado de 240 g/m² que preserva su silueta estructurada y firmeza lavado tras lavado.",
                "icon_svg": null
            },
            {
                "id": "benefit-3",
                "title": "Trazabilidad y confección justa",
                "description": "Producción ética local en Colombia que remunera con justicia a talleres artesanales sin intermediarios opacos.",
                "icon_svg": null
            },
            {
                "id": "benefit-4",
                "title": "Compra humana y asistida",
                "description": "Atención directa vía WhatsApp con asesores reales para coordinar entalle, reservas y despachos sin fricción.",
                "icon_svg": null
            }
        ]
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
),
(
    'how_it_works',
    '{
        "badge": "Proceso transparente",
        "title": "Cómo funciona la compra de autor",
        "subtitle": "Sin intermediarios opacos ni carritos impersonales. Tres pasos directos desde nuestro taller hasta tus manos.",
        "steps": [
            {
                "number": "01",
                "title": "Elige tu lienzo textil",
                "description": "Explora las obras del drop activo, consulta la tabla de medidas y selecciona tu talla antes de que se agote el tiraje numerado.",
                "icon_svg": null
            },
            {
                "number": "02",
                "title": "Confirma vía WhatsApp",
                "description": "Un asesor valida tu selección, resuelve inquietudes de entalle y asegura tu número de serie exclusivo sin pasarelas confusas.",
                "icon_svg": null
            },
            {
                "number": "03",
                "title": "Recibe tu pieza numerada",
                "description": "Tu camiseta llega empacada en caja coleccionable con certificado de autenticidad firmado y sello de confección ética en Colombia.",
                "icon_svg": null
            }
        ]
    }'::jsonb,
    '{
        "badge": "Proceso transparente",
        "title": "Cómo funciona la compra de autor",
        "subtitle": "Sin intermediarios opacos ni carritos impersonales. Tres pasos directos desde nuestro taller hasta tus manos.",
        "steps": [
            {
                "number": "01",
                "title": "Elige tu lienzo textil",
                "description": "Explora las obras del drop activo, consulta la tabla de medidas y selecciona tu talla antes de que se agote el tiraje numerado.",
                "icon_svg": null
            },
            {
                "number": "02",
                "title": "Confirma vía WhatsApp",
                "description": "Un asesor valida tu selección, resuelve inquietudes de entalle y asegura tu número de serie exclusivo sin pasarelas confusas.",
                "icon_svg": null
            },
            {
                "number": "03",
                "title": "Recibe tu pieza numerada",
                "description": "Tu camiseta llega empacada en caja coleccionable con certificado de autenticidad firmado y sello de confección ética en Colombia.",
                "icon_svg": null
            }
        ]
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
),
(
    'drop_gallery',
    '{
        "eyebrow": "Drop Activo · Colecciones",
        "title": "Pasillo de Autor",
        "mouse_hint": "Desplázate para avanzar",
        "touch_hint": "Desliza para avanzar",
        "tag_action_text": "Ver"
    }'::jsonb,
    '{
        "eyebrow": "Drop Activo · Colecciones",
        "title": "Pasillo de Autor",
        "mouse_hint": "Desplázate para avanzar",
        "touch_hint": "Desliza para avanzar",
        "tag_action_text": "Ver"
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
),
(
    'social_proof',
    '{
        "badge": "Comunidad y respaldo",
        "title": "La voz de quienes visten autor",
        "subtitle": "Diseñadores, creativos y coleccionistas que apuestan por prendas con postura y confección ética en Colombia.",
        "stats": [
            {"value": "100", "label": "Piezas numeradas por drop"},
            {"value": "240g", "label": "Gramaje textil en algodón peinado"},
            {"value": "4.9/5", "label": "Satisfacción en atención asistida"}
        ],
        "testimonials": [
            {
                "id": "t-1",
                "position": 1,
                "quote": "El gramaje de 240 gramos se siente pesado y prémium desde el primer tacto. La ilustración en serigrafía no tiene esa textura plástica incómoda; se funde con el tejido.",
                "author": "Mateo Cifuentes",
                "role": "Director Creativo",
                "city": "Bogotá",
                "item": "Camiseta Tótem · Talla L"
            },
            {
                "id": "t-2",
                "position": 2,
                "quote": "Compré en preventa asistida por WhatsApp. El equipo resolvió mis dudas de entalle oversize y el certificado con número de serie es un detalle de colección brutal.",
                "author": "Juliana Vargas",
                "role": "Diseñadora Gráfica",
                "city": "Medellín",
                "item": "Camiseta Metamorfosis · Talla M"
            },
            {
                "id": "t-3",
                "position": 3,
                "quote": "Es difícil encontrar marcas independientes en Colombia con este rigor en patronaje y postura gráfica. No encoge al lavar y el cuello mantiene su forma intacta.",
                "author": "Daniel Restrepo",
                "role": "Arquitecto y Coleccionista",
                "city": "Cali",
                "item": "Camiseta Vórtice · Talla XL"
            }
        ]
    }'::jsonb,
    '{
        "badge": "Comunidad y respaldo",
        "title": "La voz de quienes visten autor",
        "subtitle": "Diseñadores, creativos y coleccionistas que apuestan por prendas con postura y confección ética en Colombia.",
        "stats": [
            {"value": "100", "label": "Piezas numeradas por drop"},
            {"value": "240g", "label": "Gramaje textil en algodón peinado"},
            {"value": "4.9/5", "label": "Satisfacción en atención asistida"}
        ],
        "testimonials": [
            {
                "id": "t-1",
                "position": 1,
                "quote": "El gramaje de 240 gramos se siente pesado y prémium desde el primer tacto. La ilustración en serigrafía no tiene esa textura plástica incómoda; se funde con el tejido.",
                "author": "Mateo Cifuentes",
                "role": "Director Creativo",
                "city": "Bogotá",
                "item": "Camiseta Tótem · Talla L"
            },
            {
                "id": "t-2",
                "position": 2,
                "quote": "Compré en preventa asistida por WhatsApp. El equipo resolvió mis dudas de entalle oversize y el certificado con número de serie es un detalle de colección brutal.",
                "author": "Juliana Vargas",
                "role": "Diseñadora Gráfica",
                "city": "Medellín",
                "item": "Camiseta Metamorfosis · Talla M"
            },
            {
                "id": "t-3",
                "position": 3,
                "quote": "Es difícil encontrar marcas independientes en Colombia con este rigor en patronaje y postura gráfica. No encoge al lavar y el cuello mantiene su forma intacta.",
                "author": "Daniel Restrepo",
                "role": "Arquitecto y Coleccionista",
                "city": "Cali",
                "item": "Camiseta Vórtice · Talla XL"
            }
        ]
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
),
(
    'faq',
    '{
        "badge": "Respuestas claras",
        "title": "Preguntas frecuentes",
        "subtitle": "Todo lo que necesitas saber sobre nuestros tirajes limitados, materiales y proceso de compra asistida.",
        "items": [
            {
                "id": "faq-1",
                "position": 1,
                "question": "¿Cuántas unidades se producen por cada diseño?",
                "answer": "Cada drop se compone de un tiraje cerrado de 100 camisetas numeradas. Una vez agotada la edición, la gráfica no vuelve a estamparse en la misma combinación cromática, garantizando la exclusividad de tu pieza."
            },
            {
                "id": "faq-2",
                "position": 2,
                "question": "¿Qué tipo de tela y gramaje textil utilizan?",
                "answer": "Confeccionamos en algodón 100% peinado nacional con un gramaje de 240 gramos por metro cuadrado. Esto otorga una caída pesada y estructurada que no se deforma ni se transparenta con el uso continuo."
            }
        ]
    }'::jsonb,
    '{
        "badge": "Respuestas claras",
        "title": "Preguntas frecuentes",
        "subtitle": "Todo lo que necesitas saber sobre nuestros tirajes limitados, materiales y proceso de compra asistida.",
        "items": [
            {
                "id": "faq-1",
                "position": 1,
                "question": "¿Cuántas unidades se producen por cada diseño?",
                "answer": "Cada drop se compone de un tiraje cerrado de 100 camisetas numeradas. Una vez agotada la edición, la gráfica no vuelve a estamparse en la misma combinación cromática, garantizando la exclusividad de tu pieza."
            },
            {
                "id": "faq-2",
                "position": 2,
                "question": "¿Qué tipo de tela y gramaje textil utilizan?",
                "answer": "Confeccionamos en algodón 100% peinado nacional con un gramaje de 240 gramos por metro cuadrado. Esto otorga una caída pesada y estructurada que no se deforma ni se transparenta con el uso continuo."
            }
        ]
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
),
(
    'final_cta',
    '{
        "badge": "Asegura tu pieza",
        "title": "El arte gráfico no espera a nadie",
        "description": "Nuestras prendas son de tiraje estrictamente limitado y numerado a 100 unidades por referencia. Explora el drop activo antes de que se agote la producción.",
        "cta_text": "Explorar colección",
        "cta_destination": "#drop-activo",
        "divider_text": "O únete a la comunidad de acceso prioritario",
        "lead_form": {
            "title": "Sé el primero en acceder al próximo drop",
            "description": "Recibe una invitación privada antes del lanzamiento público para asegurar tu talla y número de serie exclusivo."
        }
    }'::jsonb,
    '{
        "badge": "Asegura tu pieza",
        "title": "El arte gráfico no espera a nadie",
        "description": "Nuestras prendas son de tiraje estrictamente limitado y numerado a 100 unidades por referencia. Explora el drop activo antes de que se agote la producción.",
        "cta_text": "Explorar colección",
        "cta_destination": "#drop-activo",
        "divider_text": "O únete a la comunidad de acceso prioritario",
        "lead_form": {
            "title": "Sé el primero en acceder al próximo drop",
            "description": "Recibe una invitación privada antes del lanzamiento público para asegurar tu talla y número de serie exclusivo."
        }
    }'::jsonb,
    false,
    clock_timestamp(),
    'system:migration',
    'system:migration'
)
ON CONFLICT (section_key) DO NOTHING;
