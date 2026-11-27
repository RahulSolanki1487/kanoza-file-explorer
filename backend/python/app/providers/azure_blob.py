from __future__ import annotations

from typing import Any

from ..models import FileItem, ListPage, NotFound
from .base import StorageProvider, normalize_path, prefix_for


def _iso(dt) -> str | None:
    return dt.isoformat().replace("+00:00", "Z") if dt else None


class AzureBlobStorageProvider(StorageProvider):
    """`container` is an azure.storage.blob.ContainerClient (injected). Needs the Storage Blob Data Reader role."""

    def __init__(self, container: Any, page_size: int = 100, scan_limit: int = 50_000):
        self._c, self._page_size, self._scan_limit = container, page_size, scan_limit

    def list(self, path: str, token: str | None = None) -> ListPage:
        prefix = prefix_for(path)
        pages = self._c.walk_blobs(name_starts_with=prefix, delimiter="/", results_per_page=self._page_size).by_page(token)
        page = next(pages)
        items = []
        for entry in page:
            if hasattr(entry, "prefix"):  # virtual folder (BlobPrefix)
                items.append(FileItem(name=entry.name[len(prefix):].rstrip("/"), path=entry.name.rstrip("/"), isFolder=True))
            elif entry.name != prefix:
                items.append(self._file(entry))
        return ListPage(items, pages.continuation_token or None)

    def search(self, query: str, path: str, limit: int) -> list[FileItem]:
        needle, found = query.lower(), []
        for scanned, blob in enumerate(self._c.list_blobs(name_starts_with=prefix_for(path))):
            if scanned >= self._scan_limit:
                break
            if needle in blob.name.rsplit("/", 1)[-1].lower():
                found.append(self._file(blob))
                if len(found) >= limit:
                    break
        return found

    def metadata(self, path: str) -> FileItem:
        name = normalize_path(path)
        try:
            props = self._c.get_blob_client(name).get_blob_properties()
        except Exception as e:  # azure.core.exceptions.ResourceNotFoundError
            if type(e).__name__ == "ResourceNotFoundError":
                raise NotFound(path) from e
            raise
        item = self._file(props)
        item.created = _iso(props.creation_time)
        item.metadata.update({k: str(v) for k, v in (props.metadata or {}).items()})
        return item

    @staticmethod
    def _file(blob) -> FileItem:
        settings = getattr(blob, "content_settings", None)
        item = FileItem(name=blob.name.rsplit("/", 1)[-1], path=blob.name, isFolder=False, size=blob.size,
                        modified=_iso(blob.last_modified), contentType=getattr(settings, "content_type", None))
        tier = getattr(blob, "blob_tier", None)
        if tier:
            item.metadata["Storage tier"] = str(tier)
        if getattr(blob, "etag", None):
            item.metadata["ETag"] = str(blob.etag).strip('"')
        return item
