"""Envío de correo de confirmación. Interfaz mínima; el backend 'console' es solo para desarrollo y pruebas."""
from __future__ import annotations

import asyncio
import logging
import smtplib
from email.message import EmailMessage
from typing import Protocol

from .config import Settings

log = logging.getLogger("zaven.mail")


class Mailer(Protocol):
    async def send_confirmation(self, to: str, name: str | None, link: str) -> None: ...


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

    async def send_confirmation(self, to: str, name: str | None, link: str) -> None:
        self.outbox.append({"to": to, "name": name, "link": link})
        log.info("confirmation_mail queued (console backend) to=%s***", to[:1])


class SmtpMailer:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def _send(self, msg: EmailMessage) -> None:
        s = self.settings
        with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=10) as smtp:
            smtp.starttls()
            if s.smtp_user:
                smtp.login(s.smtp_user, s.smtp_password)
            smtp.send_message(msg)

    async def send_confirmation(self, to: str, name: str | None, link: str) -> None:
        try:
            await asyncio.to_thread(self._send, _compose(self.settings, to, name, link))
        except Exception:  # el usuario puede reintentar; no se filtra nada al cliente
            log.exception("confirmation_mail_failed")


def build_mailer(settings: Settings) -> Mailer:
    return SmtpMailer(settings) if settings.mail_backend == "smtp" else ConsoleMailer(settings)
