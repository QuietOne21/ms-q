import logging
from logging.handlers import RotatingFileHandler
from fastapi import Request

logger = logging.getLogger("security")
logger.setLevel(logging.INFO)
logger.propagate = False

if not logger.handlers:
    formatter = logging.Formatter("%(asctime)s %(levelname)s %(message)s")

    console = logging.StreamHandler()
    console.setFormatter(formatter)
    logger.addHandler(console)

    logfile = RotatingFileHandler(
        "security.log", maxBytes=1_000_000, backupCount=3, encoding="utf-8"
    )
    logfile.setFormatter(formatter)
    logger.addHandler(logfile)

def security_event(event: str, request: Request, level: int =logging.WARNING, **details) -> None:
    ip = request.client.host if request.client else "unknown"
    extra = " ".join(f"{key}={value}" for key, value in details.items())
    logger.log(level, "event=%s ip=%s %s", event, ip, extra) 