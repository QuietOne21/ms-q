from typing import Literal, Optional
from pydantic import BaseModel, Field

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=10)

NavigateTarget = Literal[
    "home", "restaurants", "my_reservations", "restaurant_detail", "admin_dashboard"
]

class NavigateAction(BaseModel):
    type: Literal["navigate"] = "navigate"
    target: NavigateTarget
    restaurant_id: Optional[int] = None

class ChatResponse(BaseModel):
    reply: str
    actions: list[NavigateAction] = []