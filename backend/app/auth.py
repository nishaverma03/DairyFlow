import hashlib
import os
import secrets
import time

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import Integer, String, delete
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database import get_engine
from app.models import Base

router = APIRouter(prefix="/api/session", tags=["Sign in"])
SESSION_SECONDS = 7 * 24 * 60 * 60


class ManagerSession(Base):
    __tablename__ = "dairy_manager_sessions"

    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    manager_digest: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[int] = mapped_column(Integer)


class SessionInput(BaseModel):
    key: str = Field(min_length=1, max_length=1024)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def valid_session(token, manager_key):
    with Session(get_engine()) as db:
        saved = db.get(ManagerSession, digest(token))
        return bool(
            saved
            and saved.expires_at > int(time.time())
            and secrets.compare_digest(saved.manager_digest, digest(manager_key))
        )


@router.post("")
def create_session(body: SessionInput, response: Response):
    key = os.getenv("DAIRYFLOW_MANAGER_KEY")
    if not key:
        raise HTTPException(503, "Manager access is not configured")
    if not secrets.compare_digest(body.key.encode(), key.encode()):
        raise HTTPException(401, "Manager key was rejected")
    now = int(time.time())
    token = secrets.token_urlsafe(48)
    with Session(get_engine()) as db:
        db.execute(delete(ManagerSession).where(ManagerSession.expires_at <= now))
        db.add(ManagerSession(
            digest=digest(token),
            manager_digest=digest(key),
            expires_at=now + SESSION_SECONDS,
        ))
        db.commit()
    response.headers["Cache-Control"] = "no-store"
    return {"token": token, "expires_at": (now + SESSION_SECONDS) * 1000}


@router.delete("", status_code=204)
def end_session(request: Request):
    authorization = request.headers.get("authorization", "")
    if authorization.startswith("Bearer "):
        with Session(get_engine()) as db:
            db.execute(delete(ManagerSession).where(
                ManagerSession.digest == digest(authorization[7:])
            ))
            db.commit()
    return Response(status_code=204, headers={"Cache-Control": "no-store"})
