from fastapi import FastAPI, Request

from app.database import engine
from sqlalchemy import text
from app.database import engine, Base

from app.models import (user, restaurant, restaurant_table, menu_category, menu_item, reservation, payment, order, review)

from app.routes import (auth, restaurants, tables, menu_categories, menu_items, reservations, orders, payments, reviews, stats)

from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.rate_limit import limiter

import logging
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

import os
from dotenv import load_dotenv

from app.security_log import security_event

from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

IS_DEV = os.getenv("ENVIRONMENT", "production") == "development"


app = FastAPI(
    docs_url="/docs" if IS_DEV else None,
    redoc_url="/redoc" if IS_DEV else None,
    openapi_url="/openapi.json" if IS_DEV else None,
)

app.add_middleware(
    CORSMiddleware,
    expose_headers=["Content-Disposition"],
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    security_event("rate_limit_exceed", request, path=request.url.path)
    return _rate_limit_exceeded_handler(request, exc)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

logger = logging.getLogger("uvicorn.error")

@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError):
    logger.warning("Integrity error on %s %s: %s", request.method, request.url.path, exc.orig)
    return JSONResponse(
        status_code=409,
        content={"detail": "This request conflicts with existing data"},
    )

app.include_router(auth.router)
app.include_router(restaurants.router)
app.include_router(tables.router)
app.include_router(menu_categories.router)
app.include_router(menu_items.router)
app.include_router(reservations.router)
app.include_router(orders.router)
app.include_router(payments.router)
app.include_router(reviews.router)
app.include_router(stats.router)

@app.get("/health")
def health_check():
    return {"status":"ok"}

@app.get("/db-check")
def db_check():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"database": "connected"}


