import boto3
import pytest
from fastapi.testclient import TestClient
from moto import mock_aws

from app.main import create_app
from app.providers.azure_blob import AzureBlobStorageProvider
from app.providers.local import LocalStorageProvider
from app.providers.s3 import S3StorageProvider
from app.settings import Settings
from app.factory import create_provider


@pytest.fixture
def root(tmp_path):
    (tmp_path / "docs" / "archive").mkdir(parents=True)
    (tmp_path / "docs" / "report.pdf").write_bytes(b"x" * 100)
    (tmp_path / "docs" / "archive" / "old.zip").write_bytes(b"y")
    (tmp_path / "readme.md").write_text("hi")
    return tmp_path


def client(provider, page=100):
    return TestClient(create_app(provider, Settings(page_size=page)))


def test_lists_folders_first_with_contract_shape(root):
    c = client(LocalStorageProvider(root))
    body = c.get("/api/files").json()
    assert [i["name"] for i in body["items"]] == ["docs", "readme.md"]
    assert body["items"][0]["isFolder"] is True and "size" not in body["items"][0]
    assert body["items"][1]["size"] == 2 and body["items"][1]["contentType"] == "text/markdown"
    assert "nextToken" not in body


def test_paging_with_next_token(root):
    c = client(LocalStorageProvider(root, page_size=1))
    first = c.get("/api/files").json()
    assert len(first["items"]) == 1 and first["nextToken"] == "1"
    second = c.get("/api/files", params={"token": first["nextToken"]}).json()
    assert [i["name"] for i in second["items"]] == ["readme.md"] and "nextToken" not in second


def test_search_is_recursive_and_capped(root):
    c = client(LocalStorageProvider(root))
    assert [i["path"] for i in c.get("/api/files/search", params={"q": "OLD"}).json()["items"]] == ["docs/archive/old.zip"]
    assert len(LocalStorageProvider(root).search("o", "", 1)) == 1


def test_metadata_and_404(root):
    c = client(LocalStorageProvider(root))
    assert c.get("/api/files/metadata", params={"path": "docs/report.pdf"}).json()["contentType"] == "application/pdf"
    assert c.get("/api/files/metadata", params={"path": "nope.txt"}).status_code == 404
    assert c.get("/api/files", params={"path": "docs/report.pdf"}).status_code == 404


@pytest.mark.parametrize("bad", ["../", "docs/../../etc", "..", "a\\..\\b"])
def test_path_traversal_is_rejected(root, bad):
    c = client(LocalStorageProvider(root))
    assert c.get("/api/files", params={"path": bad}).status_code == 400
    assert c.get("/api/files/metadata", params={"path": bad}).status_code == 400


def test_symlink_escape_is_rejected(root, tmp_path_factory):
    outside = tmp_path_factory.mktemp("outside")
    (outside / "secret.txt").write_text("s")
    try:
        (root / "link").symlink_to(outside, target_is_directory=True)
    except OSError:
        pytest.skip("symlinks not permitted on this machine")
    assert client(LocalStorageProvider(root)).get("/api/files", params={"path": "link"}).status_code == 400


def test_api_is_read_only(root):
    c = client(LocalStorageProvider(root))
    for method in ("post", "put", "delete", "patch"):
        assert getattr(c, method)("/api/files").status_code == 405


@mock_aws
def test_s3_provider_lists_pages_searches_and_reads_metadata():
    s3 = boto3.client("s3", region_name="us-east-1")
    s3.create_bucket(Bucket="test-bucket")
    for key in ["a.txt", "docs/report.pdf", "docs/archive/old.zip", "docs/b.txt"]:
        s3.put_object(Bucket="test-bucket", Key=key, Body=b"data", ContentType="application/octet-stream")
    c = client(S3StorageProvider(s3, "test-bucket", page_size=2))
    root = c.get("/api/files").json()
    assert sorted(i["name"] for i in root["items"]) == ["a.txt", "docs"]
    docs = c.get("/api/files", params={"path": "docs"}).json()
    assert "nextToken" in docs                      # 3 children, page size 2
    more = c.get("/api/files", params={"path": "docs", "token": docs["nextToken"]}).json()
    assert len(docs["items"]) + len(more["items"]) == 3
    assert [i["path"] for i in c.get("/api/files/search", params={"q": "old"}).json()["items"]] == ["docs/archive/old.zip"]
    meta = c.get("/api/files/metadata", params={"path": "docs/report.pdf"}).json()
    assert meta["size"] == 4 and "ETag" in meta["metadata"] and meta["metadata"]["Storage class"] == "STANDARD"
    assert c.get("/api/files/metadata", params={"path": "missing"}).status_code == 404


def test_azure_provider_maps_blobs_and_prefixes():
    from types import SimpleNamespace as NS
    from datetime import datetime, timezone
    now = datetime(2026, 11, 1, tzinfo=timezone.utc)
    blob = lambda n: NS(name=n, size=3, last_modified=now, creation_time=now, etag='"e1"', blob_tier="Hot",
                        content_settings=NS(content_type="text/plain"), metadata={"owner": "kim"})

    class Pages:
        """Fake of azure's ItemPaged.by_page() iterator."""
        continuation_token = "next1"
        def __init__(self, page): self._pages = iter([page])
        def __iter__(self): return self
        def __next__(self): return next(self._pages)

    class Walk(list):
        def by_page(self, token): return Pages(list(self))

    class Container:
        def walk_blobs(self, **kw):
            assert kw["name_starts_with"] == "docs/" and kw["delimiter"] == "/"
            return Walk([NS(name="docs/archive/", prefix="docs/archive/"), blob("docs/a.txt")])
        def list_blobs(self, name_starts_with=""):
            return [blob("docs/a.txt"), blob("docs/sub/b.txt")]
        def get_blob_client(self, name):
            return NS(get_blob_properties=lambda: blob(name))

    p = AzureBlobStorageProvider(Container())
    page = p.list("docs")
    assert [(i.name, i.isFolder) for i in page.items] == [("archive", True), ("a.txt", False)]
    assert page.next_token == "next1" and page.items[1].metadata["Storage tier"] == "Hot"
    assert [i.path for i in p.search("b.", "docs", 10)] == ["docs/sub/b.txt"]
    assert p.metadata("docs/a.txt").metadata["owner"] == "kim"


def test_factory_rejects_unknown_provider():
    with pytest.raises(ValueError, match="Unknown STORAGE_PROVIDER"):
        create_provider(Settings(provider="ftp"))
