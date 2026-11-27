from __future__ import annotations

import os
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Settings:
    provider: str = "local"              # local | azure | s3
    local_root: str = "./sample-files"
    azure_connection_string: str = ""
    azure_container: str = ""
    s3_bucket: str = ""
    s3_region: str | None = None
    s3_endpoint_url: str | None = None   # e.g. MinIO
    page_size: int = 100
    search_limit: int = 200
    cors_origins: list[str] = field(default_factory=lambda: ["http://localhost:5173", "http://localhost:4200"])

    @staticmethod
    def from_env(env: dict[str, str] | None = None) -> "Settings":
        e = env if env is not None else os.environ
        return Settings(
            provider=e.get("STORAGE_PROVIDER", "local").lower(),
            local_root=e.get("LOCAL_ROOT", "./sample-files"),
            azure_connection_string=e.get("AZURE_STORAGE_CONNECTION_STRING", ""),
            azure_container=e.get("AZURE_CONTAINER", ""),
            s3_bucket=e.get("S3_BUCKET", ""),
            s3_region=e.get("S3_REGION"),
            s3_endpoint_url=e.get("S3_ENDPOINT_URL"),
            page_size=int(e.get("PAGE_SIZE", "100")),
            cors_origins=[o for o in e.get("CORS_ORIGINS", "http://localhost:5173,http://localhost:4200").split(",") if o],
        )
