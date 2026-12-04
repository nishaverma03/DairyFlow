import hashlib
import os
import secrets
import time

import jwt
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
from pwdlib import PasswordHash
from sqlalchemy import Integer, String, delete, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database import get_engine
from app.models import Base

router = APIRouter(prefix="/api/session", tags=["Sign in"])
SESSION_SECONDS = 60 * 60
PASSWORDS = PasswordHash.recommended()
DUMMY_HASH = PASSWORDS.hash(secrets.token_urlsafe(32))


class ManagerSession(Base):
    __tablename__ = "dairy_manager_sessions"

    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    manager_digest: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[int] = mapped_column(Integer)


class LoginInput(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=1024)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


class AdminCredential(Base):
    __tablename__ = "dairy_admin_credentials"

    email: Mapped[str] = mapped_column(String(254), primary_key=True)
    password_hash: Mapped[str] = mapped_column(String(512))
    bootstrap_digest: Mapped[str] = mapped_column(String(64))
    reset_digest: Mapped[str | None] = mapped_column(String(64), nullable=True)
    reset_expires: Mapped[int] = mapped_column(Integer, default=0)
    last_sent: Mapped[int] = mapped_column(Integer, default=0)
    mail_window: Mapped[int] = mapped_column(Integer, default=0)
    mail_count: Mapped[int] = mapped_column(Integer, default=0)


def credential(db, email, bootstrap):
    # Concurrent startup/reset requests must create only one credential record.
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    from sqlalchemy.dialects.sqlite import insert as sqlite_insert
    insert = sqlite_insert if db.get_bind().dialect.name == "sqlite" else pg_insert
    db.execute(insert(AdminCredential).values(
        email=email, password_hash=bootstrap, bootstrap_digest=digest(bootstrap),
        reset_expires=0, last_sent=0, mail_window=0, mail_count=0,
    ).on_conflict_do_nothing(index_elements=["email"]))
    row = db.scalar(select(AdminCredential).where(AdminCredential.email == email).with_for_update())
    # Updating ADMIN_PASSWORD_HASH remains an emergency recovery mechanism.
    if not secrets.compare_digest(row.bootstrap_digest, digest(bootstrap)):
        row.password_hash = bootstrap
        row.bootstrap_digest = digest(bootstrap)
        row.reset_digest = None
        row.reset_expires = 0
    return row


def configuration():
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password_hash = os.getenv("ADMIN_PASSWORD_HASH", "")
    secret = os.getenv("JWT_SECRET", "")
    if not email or not password_hash or len(secret) < 32:
        raise HTTPException(503, "Admin login is not configured. Set ADMIN_EMAIL, ADMIN_PASSWORD_HASH and JWT_SECRET in Railway.")
    with Session(get_engine()) as db:
        row = db.get(AdminCredential, email)
        if row is None or not secrets.compare_digest(row.bootstrap_digest, digest(password_hash)):
            row = credential(db, email, password_hash)
            db.commit()
        current_hash = row.password_hash
    return email, current_hash, secret


def valid_session(token):
    email, password_hash, secret = configuration()
    try:
        claims = jwt.decode(
            token, secret, algorithms=["HS256"],
            audience="dairyflow-api", issuer="dairyflow",
            options={"require": ["exp", "iat", "sub", "jti"]},
        )
    except jwt.InvalidTokenError:
        return False
    if claims["sub"] != email:
        return False
    with Session(get_engine()) as db:
        saved = db.get(ManagerSession, digest(token))
        return bool(saved and saved.expires_at > int(time.time())
                    and secrets.compare_digest(saved.manager_digest, digest(password_hash)))


@router.post("")
def create_session(body: LoginInput, response: Response):
    email, password_hash, secret = configuration()
    email_matches = secrets.compare_digest(body.email.strip().lower().encode(), email.encode())
    try:
        matches = PASSWORDS.verify(body.password, password_hash if email_matches else DUMMY_HASH)
    except Exception:
        raise HTTPException(503, "Admin password hash is invalid")
    if not email_matches or not matches:
        raise HTTPException(401, "Email or password is incorrect")
    now = int(time.time())
    expires = now + SESSION_SECONDS
    token = jwt.encode({
        "sub": email, "iat": now, "exp": expires,
        "jti": secrets.token_urlsafe(24),
        "iss": "dairyflow", "aud": "dairyflow-api",
    }, secret, algorithm="HS256")
    with Session(get_engine()) as db:
        db.execute(delete(ManagerSession).where(ManagerSession.expires_at <= now))
        db.add(ManagerSession(digest=digest(token),
                             manager_digest=digest(password_hash), expires_at=expires))
        db.commit()
    response.headers["Cache-Control"] = "no-store"
    return {"token": token, "expires_at": expires * 1000}


@router.delete("", status_code=204)
def end_session(request: Request):
    authorization = request.headers.get("authorization", "")
    if authorization.startswith("Bearer "):
        with Session(get_engine()) as db:
            db.execute(delete(ManagerSession).where(
                ManagerSession.digest == digest(authorization[7:])))
            db.commit()
    return Response(status_code=204, headers={"Cache-Control": "no-store"})
