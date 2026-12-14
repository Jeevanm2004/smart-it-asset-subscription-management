from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.bootstrap import init_and_seed_if_empty
from app.config import settings
from app.routers import (
    assets,
    auth,
    budget,
    dashboard,
    employees,
    exports,
    reminders,
    subscriptions,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.auto_init_db:
        init_and_seed_if_empty()
    yield


app = FastAPI(
    title="Smart IT Asset & Subscription Management System API",
    description=(
        "REST API for managing employees, company-owned IT assets, software subscriptions, "
        "recurring INR expense calculations, RBAC authentication, audit histories, QR codes, "
        "CSV exports, budget tracking, cost optimization insights, and renewal reminders."
    ),
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["Health"])
def root():
    return {
        "service": "Smart IT Asset & Subscription Management System API",
        "version": "2.0.0",
        "status": "ok",
        "docs_url": "/docs",
    }


@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "healthy"}


app.include_router(auth.router)
app.include_router(employees.router)
app.include_router(assets.router)
app.include_router(subscriptions.router)
app.include_router(dashboard.router)
app.include_router(budget.router)
app.include_router(exports.router)
app.include_router(reminders.router)
