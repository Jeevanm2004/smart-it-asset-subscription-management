from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    db_host: str = "127.0.0.1"
    db_port: int = 3306
    db_name: str = "payassured_itam"
    db_user: str = "root"
    db_password: str = ""
    database_url: str | None = None
    auto_init_db: bool = False

    backend_host: str = "127.0.0.1"
    backend_port: int = 8000
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    app_timezone: str = "Asia/Kolkata"

    # JWT Authentication
    jwt_secret_key: str = "dev-only-change-me-payassured-secret-key"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720

    # Optional SMTP Configuration for renewal reminders
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "noreply@payassured.example.com"
    smtp_use_tls: bool = True

    @property
    def db_requires_ssl(self) -> bool:
        if not self.database_url:
            return False
        lower = self.database_url.lower()
        return "ssl-mode=required" in lower or "ssl_mode=required" in lower or "ssl=true" in lower

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.database_url:
            raw = self.database_url.strip()
            if raw.startswith("mysql://"):
                raw = "mysql+pymysql://" + raw[len("mysql://"):]
            parsed = urlparse(raw)
            filtered_qs = [
                (k, v)
                for k, v in parse_qsl(parsed.query, keep_blank_values=True)
                if k.lower() not in {"ssl-mode", "ssl_mode", "ssl"}
            ]
            return urlunparse(parsed._replace(query=urlencode(filtered_qs)))
        return (
            f"mysql+pymysql://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}?charset=utf8mb4"
        )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host.strip())


settings = Settings()
