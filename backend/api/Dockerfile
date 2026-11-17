# Imagen de la API (no incluye la base ni las migraciones). Construcción no verificada en este entorno.
FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /srv
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY app ./app
RUN useradd --system --uid 10001 zaven && chown -R zaven /srv
USER zaven
EXPOSE 8000
# Detrás de un proxy de confianza: --proxy-headers y ZAVEN_TRUST_FORWARDED_FOR=true
CMD ["uvicorn", "app.main:app_factory", "--factory", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
