from __future__ import annotations

import mimetypes
from typing import Any

from ..models import FileItem, ListPage, NotFound
from .base import StorageProvider, normalize_path, prefix_for


def _iso(dt) -> str | None:
    return dt.isoformat().replace("+00:00", "Z") if dt else None


class S3StorageProvider(StorageProvider):
    """`client` is a boto3 S3 client (injected so tests can use moto). Needs s3:ListBucket and s3:GetObject."""

    def __init__(self, client: Any, bucket: str, page_size: int = 100, scan_limit: int = 50_000):
        self._s3, self._bucket = client, bucket
        self._page_size, self._scan_limit = page_size, scan_limit

    def list(self, path: str, token: str | None = None) -> ListPage:
        prefix = prefix_for(path)
        args: dict[str, Any] = dict(Bucket=self._bucket, Prefix=prefix, Delimiter="/", MaxKeys=self._page_size)
        if token:
            args["ContinuationToken"] = token
        res = self._s3.list_objects_v2(**args)
        items = [FileItem(name=p["Prefix"][len(prefix):].rstrip("/"), path=p["Prefix"].rstrip("/"), isFolder=True)
                 for p in res.get("CommonPrefixes", [])]
        for o in res.get("Contents", []):
            if o["Key"] == prefix:  # the "folder placeholder" object
                continue
            items.append(self._file(o["Key"], o))
        return ListPage(items, res.get("NextContinuationToken"))

    def search(self, query: str, path: str, limit: int) -> list[FileItem]:
        prefix, needle, found, scanned = prefix_for(path), query.lower(), [], 0
        for page in self._s3.get_paginator("list_objects_v2").paginate(Bucket=self._bucket, Prefix=prefix):
            for o in page.get("Contents", []):
                scanned += 1
                if scanned > self._scan_limit:
                    return found
                if needle in o["Key"].rsplit("/", 1)[-1].lower():
                    found.append(self._file(o["Key"], o))
                    if len(found) >= limit:
                        return found
        return found

    def metadata(self, path: str) -> FileItem:
        key = normalize_path(path)
        try:
            head = self._s3.head_object(Bucket=self._bucket, Key=key)
        except self._s3.exceptions.ClientError as e:
            if e.response["Error"]["Code"] in ("404", "NoSuchKey", "NotFound"):
                raise NotFound(path) from e
            raise
        item = self._file(key, {"Size": head["ContentLength"], "LastModified": head["LastModified"]})
        item.contentType = head.get("ContentType")
        item.metadata = {"ETag": head["ETag"].strip('"'), "Storage class": head.get("StorageClass", "STANDARD"),
                         **{k: str(v) for k, v in head.get("Metadata", {}).items()}}
        return item

    @staticmethod
    def _file(key: str, o: dict) -> FileItem:
        item = FileItem(name=key.rsplit("/", 1)[-1], path=key, isFolder=False, size=o.get("Size"),
                        modified=_iso(o.get("LastModified")), contentType=mimetypes.guess_type(key)[0])
        if o.get("StorageClass"):
            item.metadata["Storage class"] = o["StorageClass"]
        if o.get("ETag"):
            item.metadata["ETag"] = o["ETag"].strip('"')
        return item
