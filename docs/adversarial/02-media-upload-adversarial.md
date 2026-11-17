# Flujo 2: Subida y Procesamiento de Media (Cloudinary)
**Archivo**: `docs/adversarial/02-media-upload-adversarial.md`  
**Owner**: Backend Lead + Infra  
**Prioridad**: P0 — RCE/SSRF/DoS potential

---

## 1. Objetivo
Garantizar que **ningún archivo subido** pueda:
- Ejecutar código en el servidor (RCE via polyglot, ImageMagick delegates)
- Acceder a recursos internos (SSRF via fetch URL)
- Agotar recursos (DoS: pixel bomb, zip bomb, decompression bomb)
- Evadir validaciones (MIME sniffing bypass, extension spoofing)
- Contaminar CDN/almacenamiento (XSS via SVG, HTML polyglot)

---

## 2. Superficie de Ataque

| Punto de Entrada | Vectores |
|------------------|----------|
| **Signed Upload (directo a Cloudinary)** | `public_id` path traversal (`../../etc/passwd`), overwrite de assets críticos, metadata injection |
| **Upload vía Backend (proxy)** | Multipart parsing crashes, filename null bytes, content-type confusion |
| **Transformaciones / Eager** | DOS via `w_999999,h_999999`, `q_auto:best` en loop, `fetch:` SSRF |
| **Admin → Público (publish)** | Bypass de validación de contenido, publicación de malware |
| **Cloudinary Webhooks** | Replay, firma HMAC bypass, inyección en callbacks |

---

## 3. Escenarios Adversariales Obligatorios

### 3.1 Path Traversal en `public_id`
```python
# tests/adversarial/media/test_public_id_traversal.py
@given(st.text(alphabet=st.characters(whitelist_categories=('L','N'), whitelist_characters='./\\'), min_size=1, max_size=200))
def test_public_id_no_traversal(public_id):
    signed = cloudinary_sign(upload_preset="admin", public_id=public_id)
    resp = client.post("/api/media/upload", json={"signed_params": signed, "file": malicious_png()})
    # Debe rechazar o sanitizar: no permitir .., /, \, null bytes
    assert resp.status_code in (400, 422)
    assert "traversal" not in resp.text.lower()  # no leak info
```

### 3.2 Polyglot Files (Imagen + Script)
```python
# Generar archivos que son válidos PNG Y contienen HTML/JS/Phar
POLYGLOTS = [
    b"\x89PNG\r\n\x1a\n" + b"IHDR" + b"A"*100 + b"<script>alert(1)</script>",  # PNG + HTML
    b"GIF89a" + b"<script>alert(1)</script>",  # GIF + HTML
    b"%PDF-1.4" + b"%<script>alert(1)</script>",  # PDF + HTML
    create_phar_polyglot(),  # PHAR + JPEG (deserialization RCE en PHP)
    create_decompression_bomb(),  # ZIP bomb dentro de PNG (zlib)
]

@pytest.mark.parametrize("polyglot", POLYGLOTS)
def test_polyglot_rejected_or_sanitized(polyglot):
    resp = upload_via_signed_url(polyglot, filename="test.png")
    # Cloudinary debe rechazar (invalid image) O sanitizar (strip metadata)
    assert resp.status_code in (400, 422, 200)
    if resp.status_code == 200:
        # Verificar que el asset entregado NO ejecuta script
        asset_url = resp.json()["secure_url"]
        content = http_get(asset_url).content
        assert b"<script>" not in content
        assert b"<?php" not in content
```

### 3.3 SSRF via `fetch:` / Remote URL Upload
```python
@given(st.sampled_from([
    "http://169.254.169.254/latest/meta-data/",  # AWS IMDS
    "http://metadata.google.internal/",
    "http://localhost:22",  # SSH
    "http://127.0.0.1:6379",  # Redis
    "file:///etc/passwd",
    "gopher://127.0.0.1:6379/_*1%0d%0a$8%0d%0aflushall",
]))
def test_fetch_ssrf_blocked(url):
    # Intentar subir via fetch: URL
    resp = client.post("/api/media/upload", json={"fetch_url": url})
    assert resp.status_code in (400, 422, 502)  # Nunca 200 con contenido interno
```

### 3.4 DoS: Pixel Bomb / Decompression Bomb
```python
def test_pixel_bomb_rejected():
    # PNG 1x1 pixel pero con dimensiones declaradas 100000x100000 (IDAT comprimido)
    bomb = create_pixel_bomb(width=100000, height=100000)
    resp = upload_via_signed_url(bomb, filename="bomb.png")
    # Cloudinary tiene límites, pero validar que NO crashea worker ni agota memoria
    assert resp.status_code in (400, 413, 422)
    # Verificar que no hay OOM en logs (memory < 500MB durante procesamiento)
```

### 3.5 Metadata / EXIF Injection
```python
@given(st.binary(min_size=100, max_size=5000))
def test_exif_stripped_or_safe(exif_payload):
    img = embed_exif(valid_jpeg(), exif_payload)
    resp = upload_via_signed_url(img, filename="exif.jpg")
    if resp.status_code == 200:
        # Verificar que metadata sensible fue removida
        asset = http_get(resp.json()["secure_url"])
        assert "GPS" not in asset.headers.get("X-Exif", "")
        assert "UserComment" not in asset.headers.get("X-Exif", "")
```

### 3.6 Overwrite de Assets Críticos
```python
def test_cannot_overwrite_protected_assets():
    # Intentar subir con public_id de logo, favicon, placeholder
    protected = ["brand/logo", "site/favicon", "placeholders/product"]
    for pid in protected:
        resp = upload_via_signed_url(valid_png(), public_id=pid)
        assert resp.status_code == 403  # Debe requerir permiso especial
```

---

## 4. Property-Based Testing (Hypothesis)

```python
# Estrategia: archivos "casi válidos" que rompen parsers
near_valid_image = st.one_of(
    st.just(create_truncated_png()),           # PNG cortado a mitad de IDAT
    st.just(create_corrupted_ihdr()),          # IHDR con width=0xFFFFFFFF
    st.just(create_multiple_idat_chunks()),    # Múltiples IDAT (algunos parsers fallan)
    st.just(create_png_with_extra_chunks()),   # Chunks desconocidos grandes
    st.just(create_jpeg_without_eoi()),        # JPEG sin marker EOI
    st.builds(embed_payload_in_png,            # Payload en chunk tEXt/zTXt
              payload=st.binary(max_size=10000)),
)

@given(near_valid_image)
def test_image_parser_resilience(corrupted):
    resp = upload_via_signed_url(corrupted, filename="test.png")
    # No debe crashear (500), solo rechazar limpio (4xx)
    assert resp.status_code != 500
```

---

## 5. Herramientas y Recursos

| Herramienta | Uso |
|-------------|-----|
| **Polyglot Generator** | `https://github.com/ bishopfox/polyglot` — genera polyglots automáticamente |
| **ImageMagick Test Suite** | `magick identify -verbose` para detectar delegates peligrosos |
| **Cloudinary Analyzer** | `cloudinary.uploader.upload(..., resource_type="raw")` para inspeccionar metadata |
| **Decompression Bomb Test** | `zlib.decompress(bomb_data)` — medir ratio compresión |
| **SSRFmap** | Automatiza pruebas SSRF contra endpoints de fetch |

---

## 6. Criterios de Aceptación

- [ ] Todos los polyglots conocidos rechazados o sanitizados (0 ejecuciones)
- [ ] SSRF vectors bloqueados (0 accesos a metadata cloud, localhost, intranet)
- [ ] Pixel/Decompression bombs: 500 errors = 0, memory spike < 200MB
- [ ] Path traversal: 0 overwrites de assets protegidos
- [ ] EXIF/GPS: stripped en 100% de assets públicos
- [ ] Webhook replay: HMAC validation obligatoria, timestamp < 5min

---

## 7. Integración CI

```yaml
jobs:
  adversarial-media:
    runs-on: ubuntu-latest
    timeout-minutes: 45
    services:
      localstack:  # para simular S3/Cloudinary local
        image: localstack/localstack
    steps:
      - uses: actions/checkout@v4
      - name: Generate polyglot corpus
        run: python scripts/generate_polyglots.py --output test_corpus/
      - name: Run adversarial media suite
        run: pytest tests/adversarial/media/ -v --hypothesis-max-examples=5000
      - name: SSRF validation
        run: python scripts/test_ssrf.py --target $CLOUDINARY_UPLOAD_URL
```

---

## 8. Referencias de Código del Proyecto

- `backend/api/tests/test_media_upload.py` — tests actuales
- `backend/api/tests/test_cloudinary_service.py` — servicio wrapper
- `backend/api/tests/test_admin_media_cover.py` — cover upload
- `backend/api/tests/test_admin_to_public_media.py` — flujo publish
- `frontend/src/tests/media-upload.test.ts` — cliente upload
- `backend/api/app/services/cloudinary.py` — implementación core