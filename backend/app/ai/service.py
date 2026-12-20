from app.models.user import User
from app.schemas.assistant import ChatMessage, ChatResponse, NavigateAction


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