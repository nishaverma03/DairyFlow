import asyncio
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.management import router as management_router
from app.api.routes import router
from app.database import get_engine
from app.models import Base
from app.attendance_automation import attendance_loop, mark_missing_absent
from app.farm import router as farm_router
from app.staff import router as staff_router
from app.auth import router as session_router
from app.password_reset import router as password_router
from app.report_email import router as report_email_router, monthly_email_loop


@asynccontextmanager
async def lifespan(app):
    engine = get_engine()
    Base.metadata.create_all(engine)
    await asyncio.to_thread(mark_missing_absent, engine)
    worker = asyncio.create_task(attendance_loop(engine))
    email_worker = asyncio.create_task(monthly_email_loop())
    try:
        yield
    finally:
        email_worker.cancel()
        with suppress(asyncio.CancelledError):
            await email_worker
        worker.cancel()
        with suppress(asyncio.CancelledError):
            await worker
        engine.dispose()


app = FastAPI(
    lifespan=lifespan,
    title="DairyFlow API",
    description="Backend API for DairyFlow dairy management system",
    version="1.0.0",
)

# Allow requests from the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://dairyflow.nv200303.workers.dev",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(management_router)
app.include_router(session_router)
app.include_router(report_email_router)
app.include_router(password_router)

app.include_router(staff_router)

app.include_router(farm_router)
