from __future__ import annotations

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

from .factory import create_provider
from .models import InvalidPath, NotFound
from .providers.base import StorageProvider
from .settings import Settings


def create_app(provider: StorageProvider | None = None, settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    provider = provider or create_provider(settings)
    app = FastAPI(title="Kanoza File Explorer API (read-only)")
    # Auth hook: add a dependency here (e.g. validate a bearer token) and pass it to the routes' `dependencies=`.
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["GET"], allow_headers=["*"])

    def get_provider() -> StorageProvider:
        return provider

    @app.exception_handler(InvalidPath)
    async def _bad(_: Request, e: InvalidPath):
        from fastapi.responses import JSONResponse
        return JSONResponse({"error": str(e)}, status_code=400)

    @app.exception_handler(NotFound)
    async def _missing(_: Request, e: NotFound):
        from fastapi.responses import JSONResponse
        return JSONResponse({"error": f"Not found: {e}"}, status_code=404)

    @app.get("/api/files")
    def list_files(path: str = "", token: str | None = None, p: StorageProvider = Depends(get_provider)):
        page = p.list(path, token)
        body = {"path": path, "items": [i.to_json() for i in page.items]}
        if page.next_token:
            body["nextToken"] = page.next_token
        return body

    @app.get("/api/files/search")
    def search_files(q: str = Query(min_length=1), path: str = "", p: StorageProvider = Depends(get_provider)):
        return {"path": path, "items": [i.to_json() for i in p.search(q, path, settings.search_limit)]}

    @app.get("/api/files/metadata")
    def file_metadata(path: str = Query(min_length=1), p: StorageProvider = Depends(get_provider)):
        return p.metadata(path).to_json()

    return app


def app_factory() -> FastAPI:  # uvicorn app.main:app_factory --factory
    return create_app()
