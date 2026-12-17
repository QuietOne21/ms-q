from datetime import date, datetime
from zoneinfo import ZoneInfo

LOCAL_TZ = ZoneInfo("Africa/Johannesburg")

def local_today() -> date:
    return datetime.now(LOCAL_TZ).date()

def month_bounds(today: date) -> tuple[datetime, datetime]:
    start = datetime(today.year, today.month, 1)
    if today.month == 12:
        end = datetime(today.year + 1, 1, 1)
    else:
        end = datetime(today.year, today.month + 1, 1)
    return start, end