"""Esquemas Pydantic v2 estrictos para el módulo de Email Marketing con Brevo (T009 · 036-brevo-email-campaigns)."""
from __future__ import annotations

import re
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .schemas_admin import In, Out

CampaignStatus = Literal["draft", "scheduled", "sending", "sent", "failed", "cancelled"]
DispatchMode = Literal["draft", "send_now", "schedule"]
SyncPurpose = Literal["brand_news", "launch_notification"]
SyncRunStatus = Literal["running", "completed", "partial_failure", "failed"]
IntegrationStatus = Literal["ready", "degraded"]

_CTRL_RE = re.compile(r"[\x00-\x1f\x7f]")
_IDEMPOTENCY_RE = re.compile(r"^[A-Za-z0-9_-]{16,128}$")
_SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class BrevoTemplateOut(Out):
    id: int = Field(ge=1)
    name: str
    subject: str
    is_active: bool


class BrevoListOut(Out):
    id: int = Field(ge=1)
    name: str
    confirmed_subscribers: int = Field(ge=0)


class BrevoSenderOut(Out):
    id: int = Field(ge=1)
    name: str
    email: str
    is_active: bool


class CollectionOptionOut(Out):
    slug: str
    name: str


class MarketingCatalogsOut(Out):
    integration_status: IntegrationStatus
    degraded_reason: str | None = None
    default_list_id: int | None = None
    templates: list[BrevoTemplateOut]
    lists: list[BrevoListOut]
    senders: list[BrevoSenderOut]
    collections: list[CollectionOptionOut]


class CampaignCreateIn(In):
    name: str = Field(min_length=3, max_length=120)
    subject: str = Field(min_length=3, max_length=150)
    template_id: int = Field(ge=1)
    list_id: int = Field(ge=1)
    sender_id: int = Field(ge=1)
    dispatch_mode: DispatchMode
    scheduled_at: datetime | None = None
    idempotency_key: str | None = None

    # mode="before": se valida el valor crudo ANTES de str_strip_whitespace; de lo contrario
    # un \r/\n en los bordes ("   \rasunto") sería recortado en silencio y evadiría el rechazo.
    @field_validator("name", mode="before")
    @classmethod
    def _validate_name(cls, v: object) -> object:
        if isinstance(v, str) and _CTRL_RE.search(v):
            raise ValueError("El nombre interno no puede contener caracteres de control.")
        return v

    @field_validator("subject", mode="before")
    @classmethod
    def _validate_subject(cls, v: object) -> object:
        if isinstance(v, str) and ("\r" in v or "\n" in v or _CTRL_RE.search(v)):
            raise ValueError("El asunto no puede contener saltos de línea ni caracteres de control.")
        return v

    @field_validator("idempotency_key")
    @classmethod
    def _validate_idempotency_key(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return None
        if not _IDEMPOTENCY_RE.match(v):
            raise ValueError("La clave de idempotencia debe tener entre 16 y 128 caracteres alfanuméricos, '_' o '-'.")
        return v

    @model_validator(mode="after")
    def _validate_schedule_presence(self) -> "CampaignCreateIn":
        if self.dispatch_mode == "schedule" and self.scheduled_at is None:
            raise ValueError("scheduled_at es obligatorio cuando dispatch_mode es 'schedule'.")
        if self.dispatch_mode != "schedule" and self.scheduled_at is not None:
            raise ValueError("scheduled_at solo está permitido cuando dispatch_mode es 'schedule'.")
        return self


class CampaignSummaryOut(Out):
    public_id: UUID
    brevo_campaign_id: int
    name: str
    subject: str
    status: CampaignStatus
    template_id: int
    list_id: int
    sender_name: str
    sender_email: str
    scheduled_at: datetime | None = None
    recipients_count: int = Field(ge=0)
    delivered_count: int = Field(ge=0)
    unique_opens_count: int = Field(ge=0)
    unique_clicks_count: int = Field(ge=0)
    unsubscriptions_count: int = Field(ge=0)
    failure_reason: str | None = None
    created_by: str
    dispatched_at: datetime | None = None
    completed_at: datetime | None = None
    last_reconciled_at: datetime | None = None
    created_at: datetime


class CampaignCreateOut(Out):
    campaign: CampaignSummaryOut
    partial_created: bool = False
    dispatch_error: str | None = None


class CampaignBenchmarksOut(Out):
    delivery_meets_target: bool
    open_meets_target: bool
    click_meets_target: bool
    unsubscribe_within_target: bool


class CampaignMetricsDetailOut(Out):
    sent: int = Field(ge=0)
    delivered: int = Field(ge=0)
    delivery_rate_pct: float
    unique_opens: int = Field(ge=0)
    open_rate_pct: float
    unique_clicks: int = Field(ge=0)
    click_rate_pct: float
    unsubscriptions: int = Field(ge=0)
    unsubscribe_rate_pct: float
    total_bounces: int = Field(ge=0)
    hard_bounces: int = Field(ge=0)
    soft_bounces: int = Field(ge=0)
    benchmarks: CampaignBenchmarksOut


class CampaignDetailOut(CampaignSummaryOut):
    metrics: CampaignMetricsDetailOut


class CampaignPageOut(Out):
    items: list[CampaignSummaryOut]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=50)


class ContactsSyncIn(In):
    list_id: int = Field(ge=1)
    purpose: SyncPurpose = "brand_news"
    collection_slug: str | None = None
    resume_from_run_id: UUID | None = None

    @field_validator("collection_slug")
    @classmethod
    def _validate_collection_slug(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return None
        if not _SLUG_RE.match(v):
            raise ValueError("collection_slug inválido.")
        return v

    @model_validator(mode="after")
    def _validate_purpose_collection(self) -> "ContactsSyncIn":
        if self.purpose == "launch_notification" and not self.collection_slug:
            raise ValueError("collection_slug es obligatorio cuando purpose es 'launch_notification'.")
        if self.purpose == "brand_news" and self.collection_slug is not None:
            raise ValueError("collection_slug no debe enviarse cuando purpose es 'brand_news'.")
        return self


class SyncRunOut(Out):
    sync_run_id: UUID
    list_id: int
    purpose: SyncPurpose
    collection_slug: str | None = None
    status: SyncRunStatus
    total_eligible: int = Field(ge=0)
    batches_completed: int = Field(ge=0)
    batches_total: int = Field(ge=0)
    contacts_synced: int = Field(ge=0)
    contacts_excluded: int = Field(ge=0)
    contacts_failed: int = Field(ge=0)
    duration_seconds: float | None = None
    error_summary: str | None = None
    started_at: datetime
    finished_at: datetime | None = None


class MarketingMetricsOut(Out):
    campaign_operations: dict[str, dict[str, int]]
    webhook_events: dict[str, int]
    recent_sync_runs: list[SyncRunOut]


class BrevoWebhookPayloadIn(BaseModel):
    """Payload flexible de webhooks de Brevo (ignora metadatos extra sin persistir PII)."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    event: str = Field(min_length=1, max_length=64)
    email: str = Field(min_length=3, max_length=254)
    ts_event: int | None = None
    ts_epoch: int | None = None
    camp_id: int | None = None

    @field_validator("email")
    @classmethod
    def _normalize_email(cls, v: str) -> str:
        norm = v.strip().lower()
        if "@" not in norm or "." not in norm.split("@")[-1]:
            raise ValueError("Correo electrónico inválido en webhook.")
        return norm


class BrevoWebhookAckOut(Out):
    status: Literal["ok"] = "ok"
    outcome: Literal["processed", "discarded_stale", "ignored", "not_found_noop"]
