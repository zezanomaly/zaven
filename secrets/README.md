# ZAVEN · Gestión Criptográfica de Secretos en Producción

Guía de aprovisionamiento y administración de secretos para despliegues con Docker Compose en entornos de producción, gobernada por la [Constitución del proyecto (v1.2.0)](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md) (Principio IV: Seguridad, Privacidad y Habeas Data Estricto).

> [!CAUTION]
> **REGLA CONSTITUCIONAL DE SEGURIDAD ABSOLUTA:**
> - NUNCA agregue, versione ni envíe archivos de secretos al repositorio Git.
> - Todo el contenido de este directorio (excepto este `README.md`) está estrictamente excluido en `.gitignore`.
> - Queda prohibido imprimir contraseñas o hashes en logs o pantallas compartidas; toda traza de conexión en logs debe enmascarar contraseñas (`postgresql://<user>:***@<host>:<port>/<db>`).

---

## 1. Catálogo de Secretos Requeridos en Producción

En producción (`ZAVEN_ENV=prod`), los secretos son inyectados como **Docker Secrets** montados en `/run/secrets/`:

| Archivo de Secreto | Servicio Consumidor | Propósito y Requisitos |
|---|---|---|
| `db_owner_password` | `db` (PostgreSQL 16) | Contraseña de alta entropía para `zaven_owner`. Propietario de la base de datos `zaven` y esquemas; ejecutado por `scripts/migrate.sh`. |
| `api_public_password` | `db`, `api` (FastAPI) | Contraseña para el rol `api_public` (miembro de `zaven_web`). Mínimo privilegio (`v_public_*` y funciones de leads). |
| `api_admin_password` | `db`, `api` (FastAPI) | Contraseña para el rol `api_admin` (miembro de `zaven_admin`). Permite DML en catálogo, inventario y fija `zaven.actor`. |
| `google_client_secret` | `api` (FastAPI) | Secreto de cliente emitido por Google Cloud Console para el intercambio de tokens en Google OAuth 2.0 (OIDC) + PKCE. |
| `session_secret` | `api` (FastAPI) | Cadena criptográfica aleatoria de alta entropía (mínimo 32 caracteres) para firmar y verificar cookies `zaven_admin_session`. |
| `cloudinary_api_secret` | `api` (FastAPI) | API Secret de Cloudinary para autenticar la carga de imágenes (`POST /admin/v1/media/upload`) y transformaciones automáticas. |
| `smtp_password` | `api` (FastAPI) | Contraseña de autenticación con el servidor SMTP transaccional (obligatorio en `prod` ya que `mail_backend=console` está prohibido). |
| `admin_api_keys` | `api` (FastAPI) | **Solo para `dev` y `test`**. Mapeo legado `actor:sha256hex`. **Prohibido en producción**: la bandera `ZAVEN_ALLOW_LEGACY_API_KEY=true` aborta el arranque en `prod`. |

---

## 2. Generación de Secretos Criptográficos

Ejecute los siguientes comandos en un entorno seguro antes de iniciar los contenedores de producción:

### 2.1 En Linux / macOS / WSL / Git Bash
```bash
# 1. Crear el directorio de secretos si no existe
mkdir -p secrets

# 2. Generar contraseñas de base de datos (Base64 de 32 bytes de entropía)
openssl rand -base64 32 | tr -d '\r\n' > secrets/db_owner_password
openssl rand -base64 32 | tr -d '\r\n' > secrets/api_public_password
openssl rand -base64 32 | tr -d '\r\n' > secrets/api_admin_password

# 3. Generar llave de firma de sesión HttpOnly (Base64 de 48 bytes)
openssl rand -base64 48 | tr -d '\r\n' > secrets/session_secret

# 4. Aprovisionar secretos de proveedores externos (Google, Cloudinary, SMTP)
# Reemplace con sus credenciales reales provistas por los paneles de servicio:
printf "%s" "TU_GOOGLE_CLIENT_SECRET" > secrets/google_client_secret
printf "%s" "TU_CLOUDINARY_API_SECRET" > secrets/cloudinary_api_secret
printf "%s" "TU_CONTRASENA_SMTP" > secrets/smtp_password

# 5. Proteger permisos de acceso en el host (lectura exclusiva para el propietario)
chmod 600 secrets/*
chmod 644 secrets/README.md
```

### 2.2 En PowerShell (Windows nativo)
```powershell
New-Item -ItemType Directory -Force -Path secrets

# Generar contraseñas de base de datos y firma de sesión
[Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) | Set-Content -NoNewline -Encoding utf8 secrets/db_owner_password
[Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) | Set-Content -NoNewline -Encoding utf8 secrets/api_public_password
[Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) | Set-Content -NoNewline -Encoding utf8 secrets/api_admin_password
[Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(48)) | Set-Content -NoNewline -Encoding utf8 secrets/session_secret

# Configurar secretos de proveedores
"TU_GOOGLE_CLIENT_SECRET" | Set-Content -NoNewline -Encoding utf8 secrets/google_client_secret
"TU_CLOUDINARY_API_SECRET" | Set-Content -NoNewline -Encoding utf8 secrets/cloudinary_api_secret
"TU_CONTRASENA_SMTP" | Set-Content -NoNewline -Encoding utf8 secrets/smtp_password
```

---

## 3. Claves Administrativas de Desarrollo (`admin_api_keys`)

Para entornos locales o pruebas automatizadas (`dev` o `test`) donde no se utilice Google OAuth 2.0:

```bash
# Generar clave en claro y digest sha256 con la CLI de la aplicación:
python -m app.cli admin-key operador_local

# Guardar la línea resultante (ej. operador_local:<sha256hex>) en el secreto:
echo "operador_local:<digest_sha256>" | tr -d '\r\n' > secrets/admin_api_keys
```

> [!WARNING]
> En entornos con `ZAVEN_ENV=prod`, el intento de habilitar `ZAVEN_ALLOW_LEGACY_API_KEY=true` detona una excepción inmediata al arranque (*fail-fast*), bloqueando el despliegue para garantizar que el acceso al panel se realice exclusivamente mediante Google OIDC + PKCE.

---

## 4. Permisos de Montaje y Seguridad en Contenedores

Al iniciar la pila en producción con `docker compose -f docker-compose.yml up -d`:
- En el servicio `db`: Los secretos requeridos se montan en `/run/secrets/` con permisos `0400` para lectura exclusiva del usuario de PostgreSQL.
- En el servicio `api`: Los secretos se montan en `/run/secrets/` con permisos `0444`, permitiendo la lectura segura por el usuario de sistema no privilegiado `zaven` (`uid: 10001`).
- La configuración [`Settings`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/config.py) resuelve automáticamente las credenciales desde `/run/secrets/` sin requerir variables en texto claro en los archivos de Compose.
