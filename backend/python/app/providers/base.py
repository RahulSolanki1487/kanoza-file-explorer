from __future__ import annotations

from abc import ABC, abstractmethod

from ..models import FileItem, InvalidPath, ListPage


def normalize_path(path: str) -> str:
    """'' is the root. Uses '/' and no leading/trailing slash. Rejects '..' and backslashes."""
    if "\\" in path or "\x00" in path:
        raise InvalidPath("Invalid path")
    parts = [p for p in path.split("/") if p not in ("", ".")]
    if ".." in parts:
        raise InvalidPath("Invalid path")
    return "/".join(parts)


def prefix_for(path: str) -> str:
    """Object-store key prefix for a folder path."""
    path = normalize_path(path)
    return f"{path}/" if path else ""


class StorageProvider(ABC):
    """Read-only storage abstraction. There are deliberately no write methods."""

    @abstractmethod
    def list(self, path: str, token: str | None = None) -> ListPage: ...

    @abstractmethod
    def search(self, query: str, path: str, limit: int) -> list[FileItem]: ...

    @abstractmethod
    def metadata(self, path: str) -> FileItem: ...
