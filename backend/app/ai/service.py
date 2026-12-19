from app.models.user import User, UserRole
from app.schemas.assistant import ChatMessage, ChatResponse, NavigateAction

ADMIN_ONLY_TARGETS = {"admin_dashboard"}


def sanitize_actions(actions: list[NavigateAction], user: User) -> list[NavigateAction]:
    allowed = []
    for action in actions:
        if action.target in ADMIN_ONLY_TARGETS and user.role != UserRole.res_admin:
            continue
        if action.target == "restaurant_detail" and action.restaurant_id is None:
            continue
        allowed.append(action)
    return allowed


def generate_reply(user: User, message: str, history: list[ChatMessage]) -> ChatResponse:
    text = message.lower()

    if "reservation" in text or "booking" in text:
        return ChatResponse(
            reply="Here are your reservations.",
            actions=[NavigateAction(target="my_reservations")],
        )
    if "dashboard" in text:
        return ChatResponse(
            reply="Opening the admin dashboard.",
            actions=[NavigateAction(target="admin_dashboard")],
        )
    if "restaurant" in text:
        return ChatResponse(
            reply="Here are the restaurants you can browse.",
            actions=[NavigateAction(target="restaurants")],
        )
    return ChatResponse(reply=f"(stub assistant) You said: {message}")