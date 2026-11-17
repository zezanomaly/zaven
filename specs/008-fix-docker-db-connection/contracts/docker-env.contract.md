# Infrastructure Contract: Docker Compose Environment & Network Bindings

**Feature**: `008-fix-docker-db-connection`  
**Scope**: Definición de servicios `api`, `db`, red interna `zaven-network` y variables de entorno.

---

## 1. Contrato de Red Interna (`zaven-network`)

```yaml
networks:
  zaven-network:
    driver: bridge
```

- **Aislamiento**: Todo tráfico entre `api` y `db` circula exclusivamente por la red bridge `zaven-network`.
- **Resolución de Nombres**: El servicio `api` resuelve el hostname `db` al puerto `5432` mediante el DNS interno de Docker (`127.0.0.11`).

---

## 2. Contrato de Servicio `db`

```yaml
services:
  db:
    image: postgres:16
    restart: unless-stopped
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-zaven_owner}
      POSTGRES_DB: ${POSTGRES_DB:-zaven}
      POSTGRES_PASSWORD: ${DB_OWNER_PASSWORD:-zaven_dev_owner}
      API_PUBLIC_PASSWORD: ${API_PUBLIC_PASSWORD:-zaven_dev_public}
      API_ADMIN_PASSWORD: ${API_ADMIN_PASSWORD:-zaven_dev_admin}
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U zaven_owner -d zaven"]
      interval: 5s
      timeout: 5s
      retries: 5
      start_period: 10s
    networks:
      - zaven-network
```

---

## 3. Contrato de Servicio `api`

```yaml
services:
  api:
    build:
      context: ./backend/api
      dockerfile: Dockerfile
    restart: unless-stopped
    ports:
      - "8000:8000"
    depends_on:
      db:
        condition: service_healthy
    environment:
      ZAVEN_ENV: dev
      ZAVEN_DB_HOST: db
      ZAVEN_DB_PORT: "5432"
      ZAVEN_DB_NAME: zaven
      ZAVEN_DATABASE_URL_WEB: postgresql://api_public:${API_PUBLIC_PASSWORD:-zaven_dev_public}@db:5432/${POSTGRES_DB:-zaven}
      ZAVEN_DATABASE_URL_ADMIN: postgresql://api_admin:${API_ADMIN_PASSWORD:-zaven_dev_admin}@db:5432/${POSTGRES_DB:-zaven}
    healthcheck:
      test: ["CMD-SHELL", "python -c \"import urllib.request; urllib.request.urlopen('http://localhost:8000/healthz')\""]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 10s
    networks:
      - zaven-network
```

---

## 4. Contrato de Coexistencia con Ejecución Local (Fuera de Docker)

| Entorno de Ejecución | Archivo de Origen | Host Inyectado / Resuelto | Puerto |
|---|---|---|---|
| **Docker Compose** | `docker-compose.override.yml` | `db` (normalizado en Docker) | `5432` |
| **Local Host (`uvicorn`)** | `.env` | `localhost` / `127.0.0.1` | `5432` (mapeado desde `db`) |
| **Pruebas Unitarias (`pytest`)** | `conftest.py` / mock | `localhost` (sin intervención de normalizador) | N/A |
