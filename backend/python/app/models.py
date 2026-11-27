from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class FileItem:
    name: str
    path: str
    isFolder: bool
    size: int | None = None
    modified: str | None = None
    created: str | None = None
    contentType: str | None = None
    metadata: dict[str, str] = field(default_factory=dict)

    def to_json(self) -> dict:
        """Omit empty fields so the payload matches the TypeScript FileItem contract."""
        data = {k: v for k, v in self.__dict__.items() if v not in (None, {})}
        return data


@dataclass
class ListPage:
    items: list[FileItem]
    next_token: str | None = None


class InvalidPath(ValueError):
    """The requested path is malformed or escapes the storage root."""


class NotFound(LookupError):
    """The requested file or folder does not exist."""
