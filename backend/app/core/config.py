import os
from pydantic_settings import BaseSettings
from typing import Optional

IS_VERCEL = bool(os.getenv("VERCEL"))


class Settings(BaseSettings):
    # App
    APP_NAME: str = "AI Mock Interview"
    APP_ENV: str = "development"
    SECRET_KEY: str = "dev-secret-key-change-in-production-32chars!!"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Database (use writable /tmp on Vercel serverless unless overridden)
    DATABASE_URL: str = (
        "sqlite+aiosqlite:////tmp/mock_interview.db"
        if IS_VERCEL
        else "sqlite+aiosqlite:///./mock_interview.db"
    )

    # OpenAI
    OPENAI_API_KEY: str = "sk-placeholder"
    OPENAI_MODEL: str = "gpt-4o-mini"
    WHISPER_MODEL: str = "whisper-1"

    # Google OAuth
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/auth/google/callback"

    # CORS (supports comma-separated origins)
    FRONTEND_URL: str = "http://localhost:5173"

    # File Storage (use writable /tmp on Vercel serverless unless overridden)
    UPLOAD_DIR: str = "/tmp/uploads" if IS_VERCEL else "./uploads"
    MAX_AUDIO_SIZE_MB: int = 25

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


settings = Settings()
