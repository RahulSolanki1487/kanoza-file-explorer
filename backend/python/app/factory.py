from __future__ import annotations

from typing import Callable

from .providers.base import StorageProvider
from .providers.local import LocalStorageProvider
from .settings import Settings


def _azure(s: Settings) -> StorageProvider:
    from azure.storage.blob import ContainerClient
    from .providers.azure_blob import AzureBlobStorageProvider
    return AzureBlobStorageProvider(ContainerClient.from_connection_string(s.azure_connection_string, s.azure_container), s.page_size)


def _s3(s: Settings) -> StorageProvider:
    import boto3
    from .providers.s3 import S3StorageProvider
    return S3StorageProvider(boto3.client("s3", region_name=s.s3_region, endpoint_url=s.s3_endpoint_url), s.s3_bucket, s.page_size)


# Open/closed: register a new storage service here; nothing else changes.
PROVIDERS: dict[str, Callable[[Settings], StorageProvider]] = {
    "local": lambda s: LocalStorageProvider(s.local_root, s.page_size),
    "azure": _azure,
    "s3": _s3,
}


def create_provider(settings: Settings) -> StorageProvider:
    try:
        return PROVIDERS[settings.provider](settings)
    except KeyError:
        raise ValueError(f"Unknown STORAGE_PROVIDER '{settings.provider}'. Use one of: {', '.join(PROVIDERS)}") from None
