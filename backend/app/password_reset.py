"""Single-use email password recovery for the configured DairyFlow admin."""
import hashlib
import json
import logging
import os
import secrets
import time
from urllib.request import Request as MailRequest, urlopen

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import Integer, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.auth import PASSWORDS, ManagerSession, configuration, credential, digest
from app.database import get_engine
from app.models import Base

router = APIRouter(prefix="/api/password", tags=["Password recovery"])
log = logging.getLogger(__name__)
MESSAGE = "A reset link has been requested for the admin report email. Check that inbox and spam folder. Please wait at least one minute before requesting another link."


class ResetPassword(BaseModel):
    token: str = Field(min_length=40, max_length=128)
    password: str = Field(min_length=12, max_length=128)
    confirm_password: str = Field(min_length=12, max_length=128)


class RecoveryLimit(Base):
    __tablename__ = "dairy_recovery_limits"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    window: Mapped[int] = mapped_column(Integer)
    count: Mapped[int] = mapped_column(Integer)


def limit_requests(request):
    # Never trust client-supplied X-Forwarded-For. No raw IPs are stored.
    peer = request.client.host if request.client else "unknown"
    key = hashlib.sha256(peer.encode()).hexdigest()
    now = int(time.time())
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    from sqlalchemy.dialects.sqlite import insert as sqlite_insert
    with Session(get_engine()) as db:
        insert = sqlite_insert if db.get_bind().dialect.name == "sqlite" else pg_insert
        db.execute(insert(RecoveryLimit).values(key=key, window=now, count=0)
                   .on_conflict_do_nothing(index_elements=["key"]))
        row = db.scalar(select(RecoveryLimit).where(RecoveryLimit.key == key).with_for_update())
        if now - row.window >= 900:
            row.window, row.count = now, 0
        if row.count >= 30:
            raise HTTPException(429, "Too many recovery attempts. Please try again in 15 minutes.",
                                headers={"Retry-After": "900"})
        row.count += 1
        db.commit()


def recovery_recipient():
    # Use exactly the same private Railway setting as monthly Excel reports.
    recipient = os.getenv("REPORT_ADMIN_EMAIL", "").strip()
    if not recipient or "@" not in recipient or any(c in recipient for c in "\r\n"):
        raise HTTPException(503, "The admin report email is not configured.")
    return recipient


def reset_digest(token, recipient):
    # Changing the recovery mailbox invalidates links sent to the old mailbox.
    return digest(token + "\0" + recipient.lower())


def deliver_reset():
    # Email delivery runs in the background; never accept a browser-supplied recipient.
    try:
        email, _, _ = configuration()
        recipient = recovery_recipient()
        api_key = os.getenv("BREVO_API_KEY", "").strip()
        sender = os.getenv("REPORT_SENDER_EMAIL", "").strip()
        if not api_key or not sender:
            log.warning("Password recovery email is not configured")
            return
        token = secrets.token_urlsafe(48)
        now = int(time.time())
        with Session(get_engine()) as db:
            row = credential(db, email, os.environ["ADMIN_PASSWORD_HASH"])
            if now - row.last_sent < 60:
                return
            if now - row.mail_window >= 3600:
                row.mail_window, row.mail_count = now, 0
            if row.mail_count >= 5:
                return
            row.reset_digest, row.reset_expires = reset_digest(token, recipient), now + 900
            row.last_sent, row.mail_count = now, row.mail_count + 1
            db.commit()
        # Fixed trusted URL: never construct recovery URLs from request Host headers.
        link = "https://dairyflow.nv200303.workers.dev/#reset-password=" + token
        payload = {
            "sender": {"name": "DairyFlow", "email": sender},
            "to": [{"email": recipient}],
            "subject": "Reset your DairyFlow admin password",
            "textContent": "Use this link to set a new password: " + link +
                "\nThis link expires in 15 minutes and works once. If you did not request it, ignore this email.",
            "htmlContent": '<div style="font-family:Arial,sans-serif;max-width:540px;padding:28px;border:1px solid #d1e7da;border-radius:16px">'
                '<h2 style="color:#166044">DairyFlow</h2><h3>Reset your admin password</h3>'
                '<p>Use the button below to choose a new password.</p>'
                '<p><a style="display:inline-block;background:#166044;color:white;padding:14px 22px;border-radius:8px;text-decoration:none" href="' + link + '">Set new password</a></p>'
                '<p>This link expires in 15 minutes and works once. Requesting a new link replaces the previous link.</p>'
                '<p>If you did not request this, ignore this email. Your password has not changed.</p></div>',
        }
        mail = MailRequest("https://api.brevo.com/v3/smtp/email", data=json.dumps(payload).encode(),
                           headers={"api-key": api_key, "Content-Type": "application/json"}, method="POST")
        with urlopen(mail, timeout=20) as result:
            if not json.load(result).get("messageId"):
                raise ValueError("Email not accepted")
    except Exception:
        # No provider response, email, password, token, or credentials in logs.
        log.warning("Password recovery email could not be sent; check Brevo configuration/history")


@router.post("/forgot", status_code=202)
def forgot_password(request: Request, response: Response, background: BackgroundTasks):
    limit_requests(request)
    response.headers["Cache-Control"] = "no-store"
    background.add_task(deliver_reset)
    return {"message": MESSAGE}


@router.post("/reset")
def reset_password(body: ResetPassword, request: Request, response: Response):
    limit_requests(request)
    if body.password != body.confirm_password:
        raise HTTPException(400, "The passwords do not match.")
    email, _, _ = configuration()
    recipient = recovery_recipient()
    with Session(get_engine()) as db:
        row = credential(db, email, os.environ["ADMIN_PASSWORD_HASH"])
        if not row.reset_digest or row.reset_expires <= int(time.time()) or not secrets.compare_digest(row.reset_digest, reset_digest(body.token, recipient)):
            raise HTTPException(400, "This reset link is invalid or expired. Please request a new one.")
        row.password_hash = PASSWORDS.hash(body.password)
        row.reset_digest, row.reset_expires = None, 0
        # Revoke all previous sessions in the same transaction as the password change.
        from sqlalchemy import delete
        db.execute(delete(ManagerSession))
        db.commit()
    response.headers["Cache-Control"] = "no-store"
    return {"message": "Your password has been changed. Please sign in with your new password."}
