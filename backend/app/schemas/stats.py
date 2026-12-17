from decimal import Decimal
from typing import Optional
from pydantic import BaseModel
from datetime import date


class RestaurantStats(BaseModel):
    reservations_today: int
    pending: int
    revenue_this_month: Decimal
    average_rating: Optional[float]
    review_count: int

class WeeklyStat(BaseModel):
    week_start: date
    reservations: int