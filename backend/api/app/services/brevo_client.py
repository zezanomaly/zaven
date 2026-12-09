"""Cliente asíncrono tipado para Brevo API v3 sobre httpx.AsyncClient (T007 · FR-002, FR-012, FR-020, FR-021).

Garantías:
- Cero I/O síncrono bloqueante y cero dependencias externas adicionales.
- Modelos de salida Pydantic v2 congelados (frozen=True).
- Reintentos exponenciales (1.0s, 3.0s respetando Retry-After en 429) EXCLUSIVAMENTE
  en operaciones seguras e idempotentes; 0 reintentos automáticos en creación y despacho.
- Saneamiento absoluto de api-key y correos electrónicos en mensajes de error y trazas.
"""
from __future__ import annotations

import asyncio
import logging
import re
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, Literal
from urllib.parse import quote

import httpx
from pydantic import BaseModel, ConfigDict

log = logging.getLogger("zaven.brevo")

CanonicalCampaignStatus = Literal["draft", "scheduled", "sending", "sent", "failed", "cancelled"]

_TRANSIENT_STATUS_CODES = frozenset({429, 502, 503, 504})
_RETRY_BACKOFF_SECONDS = (1.0, 3.0)
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_API_KEY_RE = re.compile(r"xkeysib-[A-Za-z0-9-]+", re.IGNORECASE)


class BrevoDegradedError(Exception):
    """Credenciales de Brevo ausentes o revocadas (HTTP 401); dispara modo degradado fail-closed."""


class BrevoProviderError(Exception):
    """Error tipado y saneado (sin PII ni secretos) originado en Brevo API v3."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 502,
        provider_code: str | None = None,
        transient: bool = False,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.provider_code = provider_code
        self.transient = transient


class BrevoTemplateDTO(BaseModel):
    model_config = ConfigDict(frozen=True)

    id: int
    name: str
    subject: str = ""
    is_active: bool = True


class BrevoListDTO(BaseModel):
    model_config = ConfigDict(frozen=True)

    id: int
    name: str
    confirmed_subscribers: int = 0


class BrevoSenderDTO(BaseModel):
    model_config = ConfigDict(frozen=True)

    id: int
    name: str
    email: str
    is_active: bool = True


class BrevoCampaignStatsDTO(BaseModel):
    model_config = ConfigDict(frozen=True)

    sent: int = 0
    delivered: int = 0
    unique_opens: int = 0
    unique_clicks: int = 0
    unsubscriptions: int = 0
    hard_bounces: int = 0
    soft_bounces: int = 0


class BrevoCampaignSnapshotDTO(BaseModel):
    model_config = ConfigDict(frozen=True)

    brevo_campaign_id: int
    status: CanonicalCampaignStatus
    scheduled_at: datetime | None = None
    recipients_count: int = 0
    stats: BrevoCampaignStatsDTO = BrevoCampaignStatsDTO()


def _scrub_sensitive_text(text: str, api_key: str = "") -> str:
    cleaned = text or ""
    if api_key:
        cleaned = cleaned.replace(api_key, "[redacted-key]")
    cleaned = _API_KEY_RE.sub("[redacted-key]", cleaned)
    cleaned = _EMAIL_RE.sub("[redacted-email]", cleaned)
    return cleaned[:300]


def _parse_iso_datetime(value: Any) -> datetime | None:
    if not value or not isinstance(value, str):
        return None
    raw = value.strip()
    if not raw:
        return None
    try:
        normalized = raw.replace("Z", "+00:00")
        dt = datetime.fromisoformat(normalized)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def map_brevo_status_to_canonical(
    raw_status: str | None,
    *,
    has_future_schedule: bool = False,
) -> CanonicalCampaignStatus:
    """Traduce el estado reportado por Brevo a la máquina cerrada de 6 estados de ZAVEN."""
    status = (raw_status or "").strip().lower()
    if status == "draft":
        return "draft"
    if status == "scheduled":
        return "scheduled"
    if status == "queued":
        return "scheduled" if has_future_schedule else "sending"
    if status in ("inprocess", "in_process", "inreview", "in_review", "sending"):
        return "sending"
    if status == "sent":
        return "sent"
    if status in ("suspended", "failed", "error"):
        return "failed"
    if status in ("cancelled", "cancelling", "archive", "archived"):
        return "cancelled"
    return "draft"


class BrevoClient:
    """Cliente HTTP asíncrono para Brevo API v3 con reintentos selectivos FR-020."""

    def __init__(
        self,
        *,
        api_key: str,
        base_url: str = "https://api.brevo.com/v3",
        connect_timeout_s: float = 5.0,
        read_timeout_s: float = 15.0,
        transport: httpx.AsyncBaseTransport | None = None,
        sleep_fn: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._api_key = (api_key or "").strip()
        self._base_url = base_url.rstrip("/")
        self._timeout = httpx.Timeout(connect=connect_timeout_s, read=read_timeout_s, write=read_timeout_s, pool=5.0)
        self._transport = transport
        self._sleep = sleep_fn

    @property
    def is_configured(self) -> bool:
        return bool(self._api_key)

    async def aclose(self) -> None:
        return None

    def _headers(self) -> dict[str, str]:
        return {
            "api-key": self._api_key,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }

    async def _request(
        self,
        method: str,
        path: str,
        *,
        idempotent: bool,
        params: dict[str, Any] | None = None,
        json_body: dict[str, Any] | None = None,
        allow_404_as_none: bool = False,
    ) -> dict[str, Any] | None:
        if not self._api_key:
            raise BrevoDegradedError("Integración Brevo no configurada en el servidor.")

        max_retries = len(_RETRY_BACKOFF_SECONDS) if idempotent else 0
        url = f"{self._base_url}/{path.lstrip('/')}"

        async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
            for attempt in range(max_retries + 1):
                try:
                    response = await client.request(
                        method,
                        url,
                        headers=self._headers(),
                        params=params,
                        json=json_body,
                    )
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    if attempt < max_retries:
                        await self._sleep(_RETRY_BACKOFF_SECONDS[attempt])
                        continue
                    raise BrevoProviderError(
                        "Tiempo de espera o error de red al comunicarse con Brevo.",
                        status_code=504 if isinstance(exc, httpx.TimeoutException) else 503,
                        provider_code="network_error",
                        transient=True,
                    ) from None

                if response.status_code == 401:
                    raise BrevoDegradedError("Credencial de Brevo inválida o revocada.")

                if response.status_code == 404 and allow_404_as_none:
                    return None

                if response.status_code in _TRANSIENT_STATUS_CODES:
                    if attempt < max_retries:
                        delay = _RETRY_BACKOFF_SECONDS[attempt]
                        if response.status_code == 429:
                            retry_after = response.headers.get("Retry-After")
                            if retry_after:
                                try:
                                    parsed = float(retry_after)
                                    if 0.0 < parsed <= 30.0:
                                        delay = parsed
                                except ValueError:
                                    pass
                        await self._sleep(delay)
                        continue
                    raise BrevoProviderError(
                        "Brevo no está disponible temporalmente o alcanzó límite de cuota.",
                        status_code=response.status_code,
                        provider_code="transient_provider_error",
                        transient=True,
                    )

                if response.status_code == 204 or not response.content:
                    return {}

                if response.status_code >= 400:
                    provider_code: str | None = None
                    safe_msg = f"Error del proveedor Brevo (HTTP {response.status_code})."
                    try:
                        payload = response.json()
                        if isinstance(payload, dict):
                            raw_code = payload.get("code")
                            provider_code = str(raw_code) if raw_code else None
                            raw_msg = payload.get("message")
                            if isinstance(raw_msg, str) and raw_msg.strip():
                                safe_msg = _scrub_sensitive_text(raw_msg, self._api_key)
                    except ValueError as json_err:
                        log.debug(
                            "brevo_error_body_not_json status=%s err=%s",
                            response.status_code,
                            type(json_err).__name__,
                        )
                    raise BrevoProviderError(
                        safe_msg,
                        status_code=response.status_code,
                        provider_code=provider_code,
                        transient=False,
                    )

                try:
                    data = response.json()
                    return data if isinstance(data, dict) else {}
                except ValueError as json_err:
                    log.debug(
                        "brevo_success_body_not_json status=%s err=%s",
                        response.status_code,
                        type(json_err).__name__,
                    )
                    return {}

        raise BrevoProviderError("Error inesperado al comunicarse con Brevo.", status_code=502, transient=True)

    # ------------------------------------------------------------------ Catálogos (FR-002)

    async def list_active_templates(self) -> list[BrevoTemplateDTO]:
        data = await self._request(
            "GET",
            "/smtp/templates",
            idempotent=True,
            params={"templateStatus": "true", "limit": 100},
        )
        raw_templates = (data or {}).get("templates") or []
        out: list[BrevoTemplateDTO] = []
        for item in raw_templates:
            if not isinstance(item, dict) or not item.get("isActive"):
                continue
            tid = item.get("id")
            if isinstance(tid, int) and tid > 0:
                out.append(
                    BrevoTemplateDTO(
                        id=tid,
                        name=str(item.get("name") or f"Plantilla #{tid}").strip(),
                        subject=str(item.get("subject") or "").strip(),
                        is_active=True,
                    )
                )
        return out

    async def list_contact_lists(self) -> list[BrevoListDTO]:
        data = await self._request(
            "GET",
            "/contacts/lists",
            idempotent=True,
            params={"limit": 50, "offset": 0},
        )
        raw_lists = (data or {}).get("lists") or []
        out: list[BrevoListDTO] = []
        for item in raw_lists:
            if not isinstance(item, dict):
                continue
            lid = item.get("id")
            if isinstance(lid, int) and lid > 0:
                subs = item.get("uniqueSubscribers")
                if not isinstance(subs, int):
                    subs = item.get("totalSubscribers")
                count = max(0, int(subs)) if isinstance(subs, int) else 0
                out.append(
                    BrevoListDTO(
                        id=lid,
                        name=str(item.get("name") or f"Lista #{lid}").strip(),
                        confirmed_subscribers=count,
                    )
                )
        return out

    async def list_verified_senders(self) -> list[BrevoSenderDTO]:
        data = await self._request("GET", "/senders", idempotent=True)
        raw_senders = (data or {}).get("senders") or []
        out: list[BrevoSenderDTO] = []
        for item in raw_senders:
            if not isinstance(item, dict) or not item.get("active"):
                continue
            sid = item.get("id")
            email = str(item.get("email") or "").strip().lower()
            name = str(item.get("name") or "").strip()
            if isinstance(sid, int) and sid > 0 and email and name:
                out.append(BrevoSenderDTO(id=sid, name=name, email=email, is_active=True))
        return out

    # ------------------------------------------------------------------ Campañas (FR-003..FR-009)

    async def create_campaign(
        self,
        *,
        name: str,
        subject: str,
        template_id: int,
        list_id: int,
        sender_id: int,
        sender_name: str,
        sender_email: str,
        scheduled_at_iso: str | None = None,
    ) -> int:
        payload: dict[str, Any] = {
            "name": name,
            "subject": subject,
            "templateId": template_id,
            "sender": {"id": sender_id, "name": sender_name, "email": sender_email},
            "recipients": {"listIds": [list_id]},
        }
        if scheduled_at_iso:
            payload["scheduledAt"] = scheduled_at_iso

        # FR-020: 0 reintentos automáticos en creación para evitar campañas duplicadas
        data = await self._request("POST", "/emailCampaigns", idempotent=False, json_body=payload)
        campaign_id = (data or {}).get("id")
        if not isinstance(campaign_id, int) or campaign_id <= 0:
            raise BrevoProviderError("Brevo no devolvió un identificador válido de campaña.", status_code=502)
        return campaign_id

    async def send_campaign_now(self, brevo_campaign_id: int) -> None:
        # FR-020: 0 reintentos automáticos en despacho inmediato
        await self._request("POST", f"/emailCampaigns/{brevo_campaign_id}/sendNow", idempotent=False)

    async def get_campaign(self, brevo_campaign_id: int) -> BrevoCampaignSnapshotDTO | None:
        data = await self._request(
            "GET",
            f"/emailCampaigns/{brevo_campaign_id}",
            idempotent=True,
            allow_404_as_none=True,
        )
        if data is None:
            return None

        scheduled_dt = _parse_iso_datetime(data.get("scheduledAt"))
        now_utc = datetime.now(timezone.utc)
        has_future_schedule = bool(scheduled_dt and scheduled_dt > now_utc)
        canonical_status = map_brevo_status_to_canonical(
            str(data.get("status") or ""),
            has_future_schedule=has_future_schedule,
        )

        raw_stats = (data.get("statistics") or {}).get("globalStats") or {}
        if not isinstance(raw_stats, dict):
            raw_stats = {}

        def _non_neg_int(val: Any) -> int:
            try:
                return max(0, int(val))
            except (TypeError, ValueError):
                return 0

        stats = BrevoCampaignStatsDTO(
            sent=_non_neg_int(raw_stats.get("sent")),
            delivered=_non_neg_int(raw_stats.get("delivered")),
            unique_opens=_non_neg_int(raw_stats.get("uniqueViews")),
            unique_clicks=_non_neg_int(raw_stats.get("uniqueClicks")),
            unsubscriptions=_non_neg_int(raw_stats.get("unsubscriptions")),
            hard_bounces=_non_neg_int(raw_stats.get("hardBounces")),
            soft_bounces=_non_neg_int(raw_stats.get("softBounces")),
        )
        recipients_count = max(stats.sent, _non_neg_int(data.get("recipientsCount")))
        return BrevoCampaignSnapshotDTO(
            brevo_campaign_id=brevo_campaign_id,
            status=canonical_status,
            scheduled_at=scheduled_dt,
            recipients_count=recipients_count,
            stats=stats,
        )

    # ------------------------------------------------------------------ Contactos (FR-010, FR-019)

    async def import_contacts_batch(
        self,
        *,
        list_id: int,
        contacts: list[dict[str, Any]],
    ) -> int:
        payload: dict[str, Any] = {
            "jsonBody": contacts,
            "listIds": [list_id],
            "updateExistingContacts": True,
            "emailBlacklist": False,
            "emptyContactsAttributes": False,
            "disableNotification": True,
        }
        data = await self._request("POST", "/contacts/import", idempotent=True, json_body=payload)
        process_id = (data or {}).get("processId")
        return int(process_id) if isinstance(process_id, int) else 0

    async def blacklist_contact(
        self,
        email: str,
        *,
        unlink_list_ids: list[int] | None = None,
    ) -> None:
        encoded = quote(email.strip().lower(), safe="")
        payload: dict[str, Any] = {"emailBlacklisted": True}
        if unlink_list_ids:
            payload["unlinkListIds"] = unlink_list_ids
        await self._request(
            "PUT",
            f"/contacts/{encoded}",
            idempotent=True,
            json_body=payload,
            allow_404_as_none=True,
        )

    async def delete_contact(
        self,
        email: str,
        *,
        unlink_list_ids: list[int] | None = None,
    ) -> None:
        encoded = quote(email.strip().lower(), safe="")
        try:
            await self._request(
                "DELETE",
                f"/contacts/{encoded}",
                idempotent=True,
                allow_404_as_none=True,
            )
        except BrevoProviderError as exc:
            if exc.status_code in (400, 403, 405):
                await self.blacklist_contact(email, unlink_list_ids=unlink_list_ids)
                return
            raise
