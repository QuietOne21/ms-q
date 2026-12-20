import datetime as dt
import logging
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Any, Callable, Optional

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.menu_category import MenuCategory
from app.models.menu_item import MenuItem
from app.models.reservation import Reservation, ReservationStatus
from app.models.restaurant import Restaurant
from app.models.review import Review
from app.models.user import User, UserRole
from app.schemas.assistant import NavigateAction, NavigateTarget
from app.ai.actions import is_action_allowed
from app.services.availability import MAX_ADVANCE_DAYS, find_available_table

logger = logging.getLogger("uvicorn.error")

ALL_ROLES = frozenset({UserRole.customer, UserRole.res_admin})


class ToolArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")


@dataclass
class ToolContext:
    db: Session
    user: User
    actions: list[NavigateAction] = field(default_factory=list)


@dataclass
class Tool:
    name: str
    description: str
    args_model: type[ToolArgs]
    handler: Callable[[ToolContext, Any], dict]
    allowed_roles: frozenset


TOOLS: dict[str, Tool] = {}


def register(tool: Tool) -> None:
    TOOLS[tool.name] = tool


def tool_definitions_for(user: User) -> list[dict]:
    return [
        {
            "name": tool.name,
            "description": tool.description,
            "parameters": tool.args_model.model_json_schema(),
        }
        for tool in TOOLS.values()
        if user.role in tool.allowed_roles
    ]


def run_tool(name: str, raw_args: dict, ctx: ToolContext) -> dict:
    tool = TOOLS.get(name)
    if tool is None or ctx.user.role not in tool.allowed_roles:
        return {"error": f"Unknown tool: {name}"}

    try:
        args = tool.args_model(**raw_args)
    except (ValidationError, TypeError):
        return {"error": "Invalid arguments for this tool"}

    try:
        return tool.handler(ctx, args)
    except Exception:
        logger.exception("Assistant tool %s failed", name)
        return {"error": "The tool failed. Try again or ask differently."}


# ---------- search_restaurants (public data) ----------

class SearchRestaurantsArgs(ToolArgs):
    query: Optional[str] = Field(
        default=None, max_length=100,
        description="Words to look for in a restaurant's name, description or address",
    )
    cuisine: Optional[str] = Field(
        default=None, max_length=100,
        description="Cuisine type, for example Italian",
    )
    limit: int = Field(default=5, ge=1, le=10, description="Maximum number of results")


def search_restaurants(ctx: ToolContext, args: SearchRestaurantsArgs) -> dict:
    query = ctx.db.query(Restaurant)
    if args.query:
        like = f"%{args.query}%"
        query = query.filter(
            Restaurant.name.ilike(like)
            | Restaurant.description.ilike(like)
            | Restaurant.address.ilike(like)
        )
    if args.cuisine:
        query = query.filter(Restaurant.cusine_type.ilike(f"%{args.cuisine}%"))

    restaurants = query.order_by(Restaurant.name, Restaurant.id).limit(args.limit).all()

    ratings = {}
    ids = [r.id for r in restaurants]
    if ids:
        rows = (
            ctx.db.query(Review.restaurant_id, func.avg(Review.rating), func.count(Review.id))
            .filter(Review.restaurant_id.in_(ids))
            .group_by(Review.restaurant_id)
            .all()
        )
        ratings = {rid: (round(float(avg), 1), count) for rid, avg, count in rows}

    return {
        "count": len(restaurants),
        "restaurants": [
            {
                "id": r.id,
                "name": r.name,
                "cuisine": r.cusine_type,
                "address": r.address,
                "description": (r.description or "")[:200],
                "reservation_fee": str(r.reservation_fee),
                "average_rating": ratings.get(r.id, (None, 0))[0],
                "review_count": ratings.get(r.id, (None, 0))[1],
            }
            for r in restaurants
        ],
    }


register(Tool(
    name="search_restaurants",
    description=(
        "Search restaurants on the platform by name, cuisine or location. "
        "Returns id, name, cuisine, address, a short description, reservation fee and rating."
    ),
    args_model=SearchRestaurantsArgs,
    handler=search_restaurants,
    allowed_roles=ALL_ROLES,
))


# ---------- get_my_reservations (private to the caller) ----------

class MyReservationsArgs(ToolArgs):
    limit: int = Field(default=5, ge=1, le=10, description="Maximum number of reservations")
    include_cancelled: bool = Field(default=False, description="Also include cancelled reservations")


def get_my_reservations(ctx: ToolContext, args: MyReservationsArgs) -> dict:
    query = (
        ctx.db.query(Reservation, Restaurant.name)
        .join(Restaurant, Restaurant.id == Reservation.restaurant_id)
        .filter(Reservation.customer_id == ctx.user.id)
    )
    if not args.include_cancelled:
        query = query.filter(Reservation.status != ReservationStatus.cancelled)

    rows = (
        query.order_by(Reservation.date.desc(), Reservation.time.desc(), Reservation.id.desc())
        .limit(args.limit)
        .all()
    )
    return {
        "reservations": [
            {
                "id": res.id,
                "restaurant": restaurant_name,
                "date": res.date.isoformat(),
                "time": res.time.strftime("%H:%M"),
                "party_size": res.party_size,
                "status": res.status.value,
            }
            for res, restaurant_name in rows
        ]
    }


register(Tool(
    name="get_my_reservations",
    description=(
        "List the logged-in user's own most recent reservations. "
        "It takes no user id: it always uses the current user."
    ),
    args_model=MyReservationsArgs,
    handler=get_my_reservations,
    allowed_roles=ALL_ROLES,
))

# ---------- get_restaurant_menu (public data) ----------

MAX_MENU_ITEMS = 60


class RestaurantMenuArgs(ToolArgs):
    restaurant_id: int = Field(ge=1, description="The restaurant's id, as returned by search_restaurants")


def get_restaurant_menu(ctx: ToolContext, args: RestaurantMenuArgs) -> dict:
    restaurant = ctx.db.query(Restaurant).filter(Restaurant.id == args.restaurant_id).first()
    if not restaurant:
        return {"error": "Restaurant not found"}

    categories = (
        ctx.db.query(MenuCategory)
        .filter(MenuCategory.restaurant_id == restaurant.id)
        .order_by(MenuCategory.id)
        .all()
    )
    items = (
        ctx.db.query(MenuItem)
        .filter(MenuItem.restaurant_id == restaurant.id, MenuItem.is_available.is_(True))
        .order_by(MenuItem.name, MenuItem.id)
        .limit(MAX_MENU_ITEMS)
        .all()
    )

    by_category = defaultdict(list)
    for item in items:
        by_category[item.category_id].append({
            "name": item.name,
            "description": (item.description or "")[:150],
            "price": str(item.price),
        })

    return {
        "restaurant": restaurant.name,
        "menu": [
            {"category": c.name, "items": by_category[c.id]}
            for c in categories
            if by_category.get(c.id)
        ],
        "truncated": len(items) == MAX_MENU_ITEMS,
    }


register(Tool(
    name="get_restaurant_menu",
    description=(
        "Get the currently available menu of one restaurant, grouped by category, "
        "with prices. Use search_restaurants first to find the restaurant's id."
    ),
    args_model=RestaurantMenuArgs,
    handler=get_restaurant_menu,
    allowed_roles=ALL_ROLES,
))


# ---------- check_availability (read-only) ----------

class CheckAvailabilityArgs(ToolArgs):
    restaurant_id: int = Field(ge=1, description="The restaurant's id, as returned by search_restaurants")
    reservation_date: str = Field(description="Date of the reservation as YYYY-MM-DD, for example 2027-01-08")
    reservation_time: str = Field(description="Time of the reservation in 24-hour HH:MM format, for example 19:00")
    party_size: int = Field(ge=1, le=20, description="Number of guests")


def parse_date(value: str) -> Optional[dt.date]:
    try:
        return dt.date.fromisoformat(value.strip())
    except ValueError:
        return None


def parse_time(value: str) -> Optional[dt.time]:
    for fmt in ("%H:%M", "%H:%M:%S"):
        try:
            return dt.datetime.strptime(value.strip(), fmt).time()
        except ValueError:
            continue
    return None


def check_availability(ctx: ToolContext, args: CheckAvailabilityArgs) -> dict:
    res_date = parse_date(args.reservation_date)
    res_time = parse_time(args.reservation_time)
    if res_date is None:
        return {"error": "reservation_date must be formatted YYYY-MM-DD, for example 2027-01-08"}
    if res_time is None:
        return {"error": "reservation_time must be 24-hour HH:MM, for example 19:00"}

    restaurant = ctx.db.query(Restaurant).filter(Restaurant.id == args.restaurant_id).first()
    if not restaurant:
        return {"error": "Restaurant not found"}

    now = ctx.db.scalar(select(func.now()))
    starts_at = dt.datetime.combine(res_date, res_time)
    if starts_at <= now:
        return {"available": False, "reason": "That date and time have already passed"}
    if starts_at > now + dt.timedelta(days=MAX_ADVANCE_DAYS):
        return {
            "available": False,
            "reason": f"Bookings can only be made up to {MAX_ADVANCE_DAYS} days ahead",
        }

    table = find_available_table(ctx.db, restaurant.id, args.party_size, res_date, res_time)
    return {
        "restaurant": restaurant.name,
        "available": table is not None,
        "reservation_fee": str(restaurant.reservation_fee),
        "note": (
            "This only checks. Availability can change before a booking is made, "
            "and the booking itself happens on the reservation page."
        ),
    }


register(Tool(
    name="check_availability",
    description=(
        "Check whether a restaurant has a free table for a date, time and party size. "
        "This only checks, it never books. Use search_restaurants first to find the id."
    ),
    args_model=CheckAvailabilityArgs,
    handler=check_availability,
    allowed_roles=ALL_ROLES,
))

# ---------- navigate (records a UI action, touches no data) ----------

class NavigateArgs(ToolArgs):
    target: NavigateTarget = Field(description="The page to open")
    restaurant_id: Optional[int] = Field(
        default=None, ge=1, description="Required only when target is restaurant_detail"
    )


def navigate(ctx: ToolContext, args: NavigateArgs) -> dict:
    restaurant_id = args.restaurant_id if args.target == "restaurant_detail" else None

    if args.target == "restaurant_detail":
        exists = ctx.db.query(Restaurant.id).filter(Restaurant.id == restaurant_id).first()
        if restaurant_id is None or not exists:
            return {"error": "restaurant_detail needs the id of an existing restaurant"}

    action = NavigateAction(target=args.target, restaurant_id=restaurant_id)
    if not is_action_allowed(action, ctx.user):
        return {"error": "The user is not allowed to open that page"}

    ctx.actions[:] = [action]   # one page change per reply: the last request wins
    return {"ok": True, "message": "The user's screen will switch to that page."}


register(Tool(
    name="navigate",
    description=(
        "Take the user to a page of the app. Targets: home, restaurants (browse all), "
        "my_reservations, restaurant_detail (needs restaurant_id), "
        "admin_dashboard (restaurant admins only). "
        "Use it when the user asks to go to or open a page."
    ),
    args_model=NavigateArgs,
    handler=navigate,
    allowed_roles=ALL_ROLES,
))