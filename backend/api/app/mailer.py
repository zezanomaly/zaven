"""Envío de correo de confirmación. Interfaz mínima; el backend 'console' es solo para desarrollo y pruebas."""
from __future__ import annotations

import asyncio
import logging
import smtplib
from collections.abc import Awaitable, Callable, Sequence
from email.message import EmailMessage
from typing import Protocol

from .config import Settings
from .lead_audit import emit_lead_audit_event

log = logging.getLogger("zaven.mail")

DEFAULT_RETRY_DELAYS_S: tuple[float, ...] = (60.0, 300.0, 900.0)


class Mailer(Protocol):
    async def send_confirmation(
        self,
        to: str,
        name: str | None,
        link: str,
        origin: str = "unknown",
    ) -> None: ...


def _compose(settings: Settings, to: str, name: str | None, link: str) -> EmailMessage:
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = settings.mail_from, to, "Confirma tu correo en ZAVEN"
    saludo = f"Hola {name}," if name else "Hola,"
    msg.set_content(
        f"{saludo}\n\nPara confirmar que quieres recibir el aviso de lanzamiento de ZAVEN, abre este enlace:\n{link}\n\n"
        "El enlace vence en unas horas y solo funciona una vez. Si no fuiste tú, ignora este mensaje: no se te "
        "enviará nada más."
    )
    return msg


class ConsoleMailer:
    """Guarda los mensajes en memoria (pruebas) y los registra SIN el destinatario completo."""

    def __init__(self, settings: Settings) -> None:
        self.settings, self.outbox = settings, []

    async def send_confirmation(
        self,
        to: str,
        name: str | None,
        link: str,
        origin: str = "unknown",
    ) -> None:
        self.outbox.append({"to": to, "name": name, "link": link, "origin": origin})
        log.info("confirmation_mail queued (console backend) to=%s***", to[:1])
        if self.settings.env == "dev":
            log.info("confirmation_mail dev_confirm_link=%s", link)


class SmtpMailer:
    """Envío SMTP asíncrono con reintentos exponenciales (1m, 5m, 15m) sin fuga de PII/secretos."""

    def __init__(
        self,
        settings: Settings,
        retry_delays: Sequence[float] = DEFAULT_RETRY_DELAYS_S,
        sleep_fn: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self.settings = settings
        self.retry_delays = tuple(retry_delays)
        self._sleep = sleep_fn

    def _send(self, msg: EmailMessage) -> None:
        s = self.settings
        with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=10) as smtp:
            smtp.starttls()
            if s.smtp_user:
                smtp.login(s.smtp_user, s.smtp_password)
            smtp.send_message(msg)

    async def send_confirmation(
        self,
        to: str,
        name: str | None,
        link: str,
        origin: str = "unknown",
    ) -> None:
        msg = _compose(self.settings, to, name, link)
        total_attempts = 1 + len(self.retry_delays)
        for attempt_idx in range(total_attempts):
            try:
                await asyncio.to_thread(self._send, msg)
                return
            except Exception as exc:  # recuperación asíncrona: nunca filtra PII/tokens/credenciales
                exc_name = type(exc).__name__
                emit_lead_audit_event(
                    origin=origin,
                    action="lead.confirmation_dispatch",
                    error_code="MAIL_DISPATCH_FAILED",
                    attempt=attempt_idx + 1,
                    exception_type=exc_name,
                )
                log.warning(
                    "confirmation_mail_failed attempt=%d/%d exc=%s",
                    attempt_idx + 1,
                    total_attempts,
                    exc_name,
                )
                if attempt_idx < len(self.retry_delays):
                    await self._sleep(self.retry_delays[attempt_idx])


def build_mailer(settings: Settings) -> Mailer:
    return SmtpMailer(settings) if settings.mail_backend == "smtp" else ConsoleMailer(settings)
