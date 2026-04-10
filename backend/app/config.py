from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    anthropic_api_key: str = ""
    model_name: str = "claude-sonnet-4-20250514"
    app_title: str = "금동이 - iM AI 금융 코디네이터"
    cors_origins: list[str] = ["http://localhost:5173"]

    # Ollama 로컬 LLM 설정
    llm_provider: str = "anthropic"  # "anthropic" | "ollama"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "gemma3:4b"

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
