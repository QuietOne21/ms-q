from fastapi import APIRouter, Depends, Request
from app.ai.service import generate_reply
from app.ai.actions import sanitize_actions
from app.auth.dependencies import get_current_user
from app.models.user import User
from app.rate_limit import limiter
from app.schemas.assistant import ChatRequest, ChatResponse

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.post("/chat", response_model=ChatResponse)
@limiter.limit("20/minute")
def chat(
    request: Request,
    data: ChatRequest,
    current_user: User = Depends(get_current_user),
):
    result = generate_reply(current_user, data.message, data.history)
    return ChatResponse(
        reply=result.reply,
        actions=sanitize_actions(result.actions, current_user),
    )