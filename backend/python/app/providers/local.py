from __future__ import annotations

import mimetypes
from datetime import datetime, timezone
from pathlib import Path

from ..models import FileItem, InvalidPath, ListPage, NotFound
from .base import StorageProvider, normalize_path


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat().replace("+00:00", "Z")


class LocalStorageProvider(StorageProvider):
    def __init__(self, root: str | Path, page_size: int = 100, scan_limit: int = 50_000):
        self._root = Path(root).resolve()
        self._page_size = page_size
        self._scan_limit = scan_limit

    def _resolve(self, path: str) -> Path:
        """Resolve inside the root; symlinks and '..' cannot escape it."""
        full = (self._root / normalize_path(path)).resolve()
        if full != self._root and not full.is_relative_to(self._root):
            raise InvalidPath("Path is outside the storage root")
        return full

    def _item(self, entry: Path) -> FileItem:
        st = entry.stat()
        is_dir = entry.is_dir()
        rel = entry.relative_to(self._root).as_posix()
        return FileItem(
            name=entry.name, path=rel, isFolder=is_dir,
            size=None if is_dir else st.st_size,
            modified=_iso(st.st_mtime), created=_iso(st.st_ctime),
            contentType=None if is_dir else mimetypes.guess_type(entry.name)[0],
        )

    def list(self, path: str, token: str | None = None) -> ListPage:
        folder = self._resolve(path)
        if not folder.is_dir():
            raise NotFound(path)
        entries = sorted(folder.iterdir(), key=lambda e: (not e.is_dir(), e.name.lower()))
        start = int(token) if token and token.isdigit() else 0
        end = start + self._page_size
        items = [self._item(e) for e in entries[start:end]]
        return ListPage(items, str(end) if end < len(entries) else None)

    def search(self, query: str, path: str, limit: int) -> list[FileItem]:
        folder = self._resolve(path)
        if not folder.is_dir():
            raise NotFound(path)
        needle, found, scanned = query.lower(), [], 0
        for entry in folder.rglob("*"):
            scanned += 1
            if scanned > self._scan_limit:
                break
            if needle in entry.name.lower() and entry.resolve().is_relative_to(self._root):
                found.append(self._item(entry))
                if len(found) >= limit:
                    break
        return found

    def metadata(self, path: str) -> FileItem:
        target = self._resolve(path)
        if not target.exists():
            raise NotFound(path)
        return self._item(target)
