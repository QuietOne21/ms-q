from fastapi import APIRouter,HTTPException, status, Depends
from sqlalchemy.orm import Session
from app.auth.dependencies import get_db, get_current_user
from app.models.user import User
from app.models.restaurant import Restaurant
from app.models.reservation import Reservation
from app.schemas.reservation import ReservationCreate, ReservationResponse
from app.services.availability import (
    find_available_table,
    expire_stale_pending_reservations,
    hold_cutoff,
    MAX_PENDING_PER_CUSTOMER,
)

from app.models.reservation import ReservationStatus

from pydantic import BaseModel
from app.routes.restaurants import get_owned_restaurant
from app.auth.dependencies import require_role
from app.models.user import UserRole

from datetime import datetime, timedelta
from sqlalchemy import func, select

from app.schemas.common import Page
from app.services.pagination import PageParams, paginate

import csv
import io
from datetime import date, datetime, timedelta
from fastapi import Query, Response

MAX_ADVANCE_DAYS = 90
MAX_EXPORT_DAYS = 366

def csv_safe(value) -> str:
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text

router = APIRouter(prefix="/reservations", tags=["reservations"])

@router.post("/", response_model=ReservationResponse)
def create_reservation(
    data: ReservationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = db.scalar(select(func.now()))
    starts_at = datetime.combine(data.date, data.time)
    if starts_at <= now:
        raise HTTPException(status_code=400, detail="Reservation must be for a future date and time")
    if starts_at > now + timedelta(days=MAX_ADVANCE_DAYS):
        raise HTTPException(
            status_code=400,
            detail=f"Reservations can only be made up to {MAX_ADVANCE_DAYS} days ahead."
        )
    
    restaurant = (
        db.query(Restaurant)
        .filter(Restaurant.id == data.restaurant_id)
        .with_for_update()
        .first()
    )
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    expire_stale_pending_reservations(db, data.restaurant_id)

    active_holds = db.query(Reservation).filter(
        Reservation.customer_id == current_user.id,
        Reservation.status == ReservationStatus.pending,
        Reservation.created_at >= hold_cutoff(),
    ).count()

    if active_holds >= MAX_PENDING_PER_CUSTOMER:
        raise HTTPException(
            status_code=400,
            detail=f"You already have {MAX_PENDING_PER_CUSTOMER} unpaid reservations. Pay for or cancel one before booking another."
        )

    table = find_available_table(
        db, data.restaurant_id, data.party_size, data.date, data.time
    )

    if not table:
        raise HTTPException(
            status_code=409,
            detail="No available table for the requested date, time, and party size",
        )

    reservation = Reservation(
        customer_id=current_user.id,
        restaurant_id=data.restaurant_id,
        table_id=table.id,
        date=data.date,
        time=data.time,
        party_size=data.party_size,
        special_requests=data.special_requests,
    )
    db.add(reservation)
    db.commit()
    db.refresh(reservation)
    return reservation

@router.get("/", response_model=Page[ReservationResponse])
def list_my_reservations(
    params: PageParams = Depends(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = (
        db.query(Reservation)
        .filter(Reservation.customer_id == current_user.id)
        .order_by(Reservation.date.desc(), Reservation.time.desc(), Reservation.id.desc())
    )
    return paginate(query, params)

@router.put("/{reservation_id}/cancel", response_model=ReservationResponse)
def cancel_reservation(
    reservation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reservation = db.query(Reservation).filter(
        Reservation.id == reservation_id,
        Reservation.customer_id == current_user.id,
    ).first()

    if not reservation:
        raise HTTPException(status_code=404, detail="Reservation not found")

    if reservation.status not in (ReservationStatus.pending, ReservationStatus.confirmed):
        raise HTTPException(
            status_code=400,
            detail=f"Cannot cancel a reservation with status '{reservation.status.value}' "
        )

    reservation.status = ReservationStatus.cancelled
    db.commit()
    db.refresh(reservation)
    return reservation



# Admin
class ReservationStatusUpdate(BaseModel):
    status: ReservationStatus

ALLOWED_TRANSITIONS = {
    ReservationStatus.pending: {ReservationStatus.confirmed},
    ReservationStatus.confirmed: {ReservationStatus.completed, ReservationStatus.no_show},
}
MUST_HAVE_STARTED = {ReservationStatus.completed, ReservationStatus.no_show}

@router.get("/restaurant/{restaurant_id}", response_model=Page[ReservationResponse])
def list_restaurant_reservations(
    restaurant_id: int,
    params: PageParams = Depends(),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.res_admin)),
):
    get_owned_restaurant(restaurant_id, current_user, db)
    query = (
        db.query(Reservation)
        .filter(Reservation.restaurant_id == restaurant_id)
        .order_by(Reservation.date.desc(), Reservation.time.desc(), Reservation.id.desc())
    )
    return paginate(query, params)

@router.put("/{reservation_id}/status", response_model=ReservationResponse)
def update_reservation_status(
    reservation_id: int,
    data: ReservationStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.res_admin)),
):
    reservation = db.query(Reservation).filter(Reservation.id == reservation_id).first()
    if not reservation:
        raise HTTPException(status_code=404, detail="Reservation not found")

    get_owned_restaurant(reservation.restaurant_id, current_user, db)

    allowed = ALLOWED_TRANSITIONS.get(reservation.status, set())
    if data.status not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot change a reservation from '{reservation.status.value}' to '{data.status.value}'"
        )

    if data.status in MUST_HAVE_STARTED:
        now = db.scalar(select(func.now()))
        starts_at = datetime.combine(reservation.date, reservation.time)
        if starts_at > now:
            raise HTTPException(
                status_code=400,
                detail="A reservation can only be marked completed or no showed after its start time",
            )

    reservation.status = data.status
    db.commit()
    db.refresh(reservation)
    return reservation

@router.get("/restaurant/{restaurant_id}/export")
def export_restaurant_reservations(
    restaurant_id: int,
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.res_admin)),
):
    get_owned_restaurant(restaurant_id, current_user, db)

    if date_to < date_from:
        raise HTTPException(status_code=400, detail="'to' must not be before 'from'")
    if (date_to - date_from).days > MAX_EXPORT_DAYS:
        raise HTTPException(
            status_code=400,
            detail=f"Date range cannot exceed {MAX_EXPORT_DAYS} days",
        )

    rows = (
        db.query(Reservation)
        .filter(
            Reservation.restaurant_id == restaurant_id,
            Reservation.date >= date_from,
            Reservation.date <= date_to,
        )
        .order_by(Reservation.date, Reservation.time, Reservation.id)
        .all()
    )

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["reservation_id", "date", "time", "party_size", "status", "special_requests"])
    for r in rows:
        writer.writerow([
            csv_safe(r.id),
            csv_safe(r.date.isoformat()),
            csv_safe(r.time.strftime("%H:%M")),
            csv_safe(r.party_size),
            csv_safe(r.status.value),
            csv_safe(r.special_requests),
        ])

    filename = f"reservations_{restaurant_id}_{date_from}_{date_to}.csv"
    return Response(
        content="\ufeff" + buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )