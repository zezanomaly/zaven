# Contract: Gramática Cerrada de Formato Enriquecido y Saneamiento Anti-XSS (`FR-012`)

**Feature**: `034-storefront-pages-cms`  
**Ámbito**: Validación en backend (`backend/api/app/services/page_validators.py`) y renderizado seguro en frontend (`frontend/src/lib/safe-rich-text.ts`) + barra de herramientas del backoffice (`frontend/src/scripts/pages/rich-text-toolbar.ts`).

---

## 1. Modos Permitidos por Contexto

| Modo | Páginas / Campos Aplicables | Construcciones Permitidas |
|---|---|---|
| `plain` | Títulos, etiquetas, preguntas, respuestas FAQ, nombres de canal, descripciones cortas | Ninguna (todo se escapa como texto literal plano). |
| `bold_only` | Párrafos de historia en `nosotros` (`story.paragraphs[]`) | Únicamente `**texto**`. |
| `legal` | Párrafos e ítems de lista en `politica_de_privacidad` y `terminos_y_condiciones` | `**texto**`, `` `código` `` y `[texto visible](destino)`. |

---

## 2. Gramática Formal (EBNF)

```ebnf
Document    = { Bold | InlineCode | SafeLink | PlainText } ;
Bold        = "**" , NonEmptyNoStarRun , "**" ;
InlineCode  = "`" , NonEmptyNoBacktick , "`" ;
SafeLink    = "[" , NonEmptyNoCloseBracket , "](" , SafeDest , ")" ;
SafeDest    = InternalPath | AnchorRef | HttpsUrl | MailtoUrl ;
InternalPath = "/" , ( ? cualquier char sin whitespace ni paréntesis ? - "/" , { ? char válido ? } ) ;
AnchorRef   = "#" , LowerAlnum , { [ "-" ] , LowerAlnum } ;
HttpsUrl    = "https://" , HostAndPath ;
MailtoUrl   = "mailto:" , ValidEmail ;
```

### Reglas Deterministas de Parsing y Seguridad

1. **Sin anidamiento arbitrario ni HTML**: Todo carácter `<`, `>`, `&`, `"`, `'` fuera o dentro de los tokens se trata estrictamente como texto literal (nunca se interpreta como etiqueta HTML).
2. **Protocolos prohibidos en `SafeLink`**:
   - Si aparece `[texto](destino)` donde `destino` no cumple `SafeDest` (p. ej. `javascript:...`, `data:...`, `vbscript:`, `http://...`, `//evil.com`, caracteres `\r\n\0`), **en validación de entrada (backend + formulario admin)** la solicitud se rechaza con HTTP `422 Unprocessable Entity` (`code="invalid_link_destination"`).
   - **Defensa en profundidad al renderizar (frontend)**: si llegara un enlace inválido por cualquier vía (datos corruptos o manipulación externa), el renderizador NUNCA emite un elemento `<a>`; degrada deterministamente a texto plano literal.
3. **Atributos emitidos por nodo DOM**:
   - `Bold` → `<strong>` con `textContent` puro.
   - `InlineCode` → `<code>` con `textContent` puro.
   - `SafeLink` → `<a>` con `href` validado y `textContent` puro; si inicia con `https://` añade `target="_blank"` y `rel="noopener noreferrer"`; nunca emite atributos `on*`, `style`, `id`, `name` ni `javascript:`.
4. **Complejidad lineal (Anti-ReDoS)**: El tokenizador escanea de izquierda a derecha con puntero entero (`O(n)`) sin retrocesos exponenciales de regex.
5. **Inmunidad contra Prototype Pollution y DOM Clobbering**: Uso exclusivo de estructuras sin prototipo o arreglos tipados; ningún campo textual puede inyectar atributos `id` o `name` en el DOM.

---

## 3. Contrato de Validación de Anclas (`AnchorId`)

- **Patrón obligatorio**: `^[a-z0-9]+(?:-[a-z0-9]+)*$` (longitud `2..50`).
- **Unicidad**: Sin duplicados dentro de la misma página (comparación case-insensitive).
- **Lista taxativa de anclas reservadas rechazadas**:
  `top`, `window`, `document`, `location`, `self`, `parent`, `frames`, `history`, `navigator`, `main-content`, `header`, `footer`, `constructor`, `prototype`, `__proto__`, `tostring`, `valueof`.
- **Protección especial**:
  - En `terminos_y_condiciones`: `retracto` es obligatoria, única y exclusiva de la cláusula con `is_protected: true`.
  - En `preguntas_frecuentes`: `cuidados` es editable/eliminable pero exige confirmación explícita en UI con advertencia del enlace del pie de página (`/preguntas-frecuentes#cuidados`).

---

## 4. Contrato de Barra de Herramientas Guiada (Backoffice)

Cada campo habilitado para `bold_only` o `legal` presenta una barra compacta encima del `<textarea>`:
- Botón **Negrita** (`aria-label="Aplicar negrita"`, min `44×44 px`): envuelve el texto seleccionado con `**...**` o inserta `**texto destacado**`.
- Botón **Notación técnica** (solo modo `legal`, `aria-label="Aplicar notación técnica"`, min `44×44 px`): envuelve con `` `...` ``.
- Botón **Insertar enlace** (solo modo `legal`, `aria-label="Insertar enlace seguro"`, min `44×44 px`): abre un panel/diálogo guiado con 2 campos (*Texto visible* y *Destino*, validando en tiempo real `/`, `#`, `https://`, `mailto:`) e inserta `[texto](destino)`.
