import os
from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "MB Solar Discover API"
    database_url: str = ""
    supabase_url: str = ""
    supabase_service_role_key: str = ""

    jwt_secret_key: str = "dev-only-change-in-production-mb-solar-discover-2026-secret-key"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480

    admin_bootstrap_email: str = "admin@mbsolarhub.com"
    admin_bootstrap_name: str = "MB Solar Hub Admin"
    admin_bootstrap_password: str = "ChangeMe@2026!"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    official_website_base_url: str = "https://www.mbsolarhub.com/"
    campaign_source_default: str = "renxt_expo_2026"
    privacy_notice_version: str = "v1.0-renxt-2026"

    @property
    def effective_database_url(self) -> str:
        url = (
            self.database_url
            or os.environ.get("POSTGRES_URL", "")
            or os.environ.get("POSTGRES_PRISMA_URL", "")
            or ""
        ).strip()
        if not url:
            if os.environ.get("VERCEL"):
                return "sqlite:////tmp/mb_solar_discover.db"
            return "sqlite:///./mb_solar_discover.db"
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+psycopg://", 1)
        if url.startswith("postgresql://") and "+psycopg" not in url:
            return url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def redirect_campaign_url(self) -> str:
        base = self.official_website_base_url.rstrip("/")
        return (
            f"{base}/?utm_source=renxt_expo&utm_medium=qr"
            "&utm_campaign=solar_discover&utm_content=lead_submission"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
