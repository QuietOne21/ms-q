import json
import logging
import os

from openai import OpenAIError
from sqlalchemy.orm import Session

from app.ai.client import get_client
from app.ai.prompt import build_system_prompt
from app.ai.tools import ToolContext, run_tool, tool_definitions_for
from app.models.user import User
from app.schemas.assistant import ChatMessage, ChatResponse, NavigateAction

logger = logging.getLogger("uvicorn.error")

MAX_TOOL_ROUNDS = 3
MAX_HISTORY = 6
FALLBACK = "Sorry, I couldn't work that out. Could you rephrase or tell me a bit more?"


class AssistantUnavailable(Exception):
    pass


def stub_reply(user: User, message: str, history: list[ChatMessage]) -> ChatResponse:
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


def parse_args(raw: str | None) -> dict:
    try:
        value = json.loads(raw or "{}")
    except json.JSONDecodeError:
        return {}
    return value if isinstance(value, dict) else {}


def generate_reply(
    db: Session, user: User, message: str, history: list[ChatMessage]
) -> ChatResponse:
    if not os.getenv("AI_API_KEY"):
        return stub_reply(user, message, history)

    model = os.getenv("AI_MODEL", "openai/gpt-oss-120b")
    effort = os.getenv("AI_REASONING_EFFORT")
    client = get_client()
    ctx = ToolContext(db=db, user=user)
    tools = [{"type": "function", "function": d} for d in tool_definitions_for(user)]

    messages = [{"role": "system", "content": build_system_prompt(user)}]
    messages += [{"role": m.role, "content": m.content} for m in history[-MAX_HISTORY:]]
    messages.append({"role": "user", "content": message})

    try:
        for round_number in range(MAX_TOOL_ROUNDS + 1):
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                tools=tools,
                tool_choice="auto" if round_number < MAX_TOOL_ROUNDS else "none",
                temperature=0.2,
                max_tokens=600,
                **({"extra_body": {"reasoning_effort": effort}} if effort else {}),
            )
            reply = response.choices[0].message

            if not reply.tool_calls:
                text = (reply.content or "").strip()
                return ChatResponse(reply=text or FALLBACK, actions=ctx.actions)

            messages.append({
                "role": "assistant",
                "content": reply.content or "",
                "tool_calls": [
                    {
                        "id": call.id,
                        "type": "function",
                        "function": {
                            "name": call.function.name,
                            "arguments": call.function.arguments,
                        },
                    }
                    for call in reply.tool_calls
                ],
            })
            for call in reply.tool_calls:
                result = run_tool(call.function.name, parse_args(call.function.arguments), ctx)
                messages.append({
                    "role": "tool",
                    "tool_call_id": call.id,
                    "content": json.dumps(result, default=str),
                })
    except OpenAIError:
        logger.exception("Assistant provider call failed")
        raise AssistantUnavailable()

    return ChatResponse(reply=FALLBACK, actions=ctx.actions)