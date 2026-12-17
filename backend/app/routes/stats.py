from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.auth.dependencies import get_db, require_role
from app.models.user import User, UserRole
from app.models.reservation import Reservation, ReservationStatus
from app.models.payment import Payment, PaymentStatus
from app.models.review import Review
from app.routes.restaurants import get_owned_restaurant
from app.schemas.stats import RestaurantStats
from app.services.availability import hold_cutoff
from app.services.time_utils import local_today, month_bounds

from collections import defaultdict
from datetime import timedelta
from fastapi import Query
from app.schemas.stats import RestaurantStats, WeeklyStat

router = APIRouter(tags=["stats"])

@router.get("/restaurants/{restaurant_id}/stats", response_model=RestaurantStats)
def get_restaurant_stats(
    restaurant_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.res_admin)),
):
    get_owned_restaurant(restaurant_id, current_user, db)

    today = local_today()
    month_start, next_month_start = month_bounds(today)

    reservations_today = db.query(func.count(Reservation.id)).filter(
        Reservation.restaurant_id == restaurant_id,
        Reservation.date == today,
        Reservation.status != ReservationStatus.cancelled,
    ).scalar()

    pending = db.query(func.count(Reservation.id)).filter(
        Reservation.restaurant_id == restaurant_id,
        Reservation.status == ReservationStatus.pending,
        Reservation.date >= today,
        Reservation.created_at >= hold_cutoff(),
    ).scalar()

    revenue = (
        db.query(func.coalesce(func.sum(Payment.amount), 0))
        .select_from(Payment)
        .join(Reservation, Reservation.id == Payment.reservation_id)
        .filter(
            Reservation.restaurant_id == restaurant_id,
            Payment.status == PaymentStatus.successful,
            Payment.created_at >= month_start,
            Payment.created_at < next_month_start,
        )
        .scalar()
    )

    avg_rating, review_count = (
        db.query(func.avg(Review.rating), func.count(Review.id))
        .filter(Review.restaurant_id == restaurant_id)
        .one()
    )

    return RestaurantStats(
        reservations_today=reservations_today,
        pending=pending,
        revenue_this_month=Decimal(revenue).quantize(Decimal("0.01")),
        average_rating=round(float(avg_rating), 2) if avg_rating is not None else None,
        review_count=review_count,
    )

@router.get("/restaurants/{restaurant_id}/stats/weekly", response_model=list[WeeklyStat])
def get_weekly_stats(
    restaurant_id: int,
    weeks: int = Query(8, ge=1, le=26),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.res_admin)),
):
    get_owned_restaurant(restaurant_id, current_user, db)

    today = local_today()
    this_monday = today - timedelta(days=today.weekday())
    first_monday = this_monday - timedelta(weeks=weeks - 1)
    range_end = this_monday + timedelta(days=7)

    daily = (
        db.query(Reservation.date, func.count(Reservation.id))
        .filter(
            Reservation.restaurant_id == restaurant_id,
            Reservation.status != ReservationStatus.cancelled,
            Reservation.date >= first_monday,
            Reservation.date < range_end,
        )
        .group_by(Reservation.date)
        .all()
    )

    per_week = defaultdict(int)
    for day, count in daily:
        monday = day - timedelta(days=day.weekday())
        per_week[monday] += count

    return [
        WeeklyStat(
            week_start=first_monday + timedelta(weeks=i),
            reservations=per_week[first_monday + timedelta(weeks=i)],
        )
        for i in range(weeks)
    ]