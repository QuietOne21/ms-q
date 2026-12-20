import os
from functools import lru_cache

from openai import OpenAI


@lru_cache
def get_client() -> OpenAI:
    return OpenAI(
        api_key=os.getenv("AI_API_KEY"),
        base_url=os.getenv("AI_BASE_URL", "https://api.groq.com/openai/v1"),
        timeout=20.0,
        max_retries=1,
    )