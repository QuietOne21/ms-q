from typing import Annotated, Generic, TypeVar
from pydantic import AfterValidator, HttpUrl, BaseModel

def _url_to_str(value: HttpUrl) -> str:
    text = str(value)
    if len(text) > 500:
        raise ValueError("URL must be at most 500 characters")
    return text

ImageUrl = Annotated[HttpUrl, AfterValidator(_url_to_str)]

T = TypeVar("T")

class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    limit: int
    offset: int