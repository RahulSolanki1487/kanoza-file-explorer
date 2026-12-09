# Reference backends (read-only)

Three equivalent implementations of the same HTTP contract. Pick the language you use; the front-end components don't care.

| Folder | Stack | Run | Test |
|---|---|---|---|
| `python/` | FastAPI | `uvicorn app.main:app_factory --factory --port 8081` | `pytest` |
| `dotnet/` | ASP.NET Core minimal API (.NET 10) | `dotnet run --project FileExplorer.Api --urls http://localhost:8081` | `dotnet test` |
| `java/` | Spring Boot 3 (Java 17) | `mvn spring-boot:run -Dspring-boot.run.arguments=--server.port=8081` | `mvn test` |

Step-by-step setup (run a backend, connect a component, or use your own API): [docs/GETTING-STARTED.md](../docs/GETTING-STARTED.md).

## Contract

| Route | Response |
|---|---|
| `GET /api/files?path=a/b&token=t` | `{ path, items: FileItem[], nextToken? }` direct children, folders first. Send `nextToken` back as `token` for the next page. |
| `GET /api/files/search?q=text&path=a/b` | `{ path, items: FileItem[] }` recursive name search, at most 200 results. |
| `GET /api/files/metadata?path=a/b/c.pdf` | One `FileItem` with provider extras in `metadata`. |

`FileItem`: `name`, `path`, `isFolder`, `size?` (bytes), `modified?`, `created?` (ISO-8601), `contentType?`, `metadata?` (string map).
Paths use `/`, no leading slash, `""` is the root. Errors: `400 {error}` for a bad path or empty query, `404 {error}` when missing. Any non-GET method returns 405.

## Choosing the storage

Set one provider; everything else is the same.

| | Local disk | Azure Blob | AWS S3 |
|---|---|---|---|
| Python (env) | `STORAGE_PROVIDER=local LOCAL_ROOT=../sample-files` | `STORAGE_PROVIDER=azure AZURE_STORAGE_CONNECTION_STRING=... AZURE_CONTAINER=files` | `STORAGE_PROVIDER=s3 S3_BUCKET=my-bucket S3_REGION=eu-west-1` (`S3_ENDPOINT_URL` for MinIO) |
| .NET (env or appsettings) | `Storage__Provider=local Storage__LocalRoot=...` | `Storage__Provider=azure Storage__AzureConnectionString=... Storage__AzureContainer=files` | `Storage__Provider=s3 Storage__S3Bucket=... Storage__S3Region=...` |
| Java (env or application.yml) | `STORAGE_PROVIDER=local STORAGE_LOCALROOT=...` | `STORAGE_PROVIDER=azure STORAGE_AZURECONNECTIONSTRING=... STORAGE_AZURECONTAINER=files` | `STORAGE_PROVIDER=s3 STORAGE_S3BUCKET=... STORAGE_S3REGION=...` |

Also: `PAGE_SIZE` (default 100) and `CORS_ORIGINS` (defaults to the Vite and Angular dev servers). S3 credentials come from the normal AWS credential chain.

## Safety

- **Read-only:** the storage interface has no write methods and only `GET` routes exist. Give the storage credential read-only access too: *Storage Blob Data Reader* on Azure, `s3:ListBucket` + `s3:GetObject` on S3.
- **Local disk:** paths containing `..` or `\` are rejected (400), and symlinks that point outside the root are rejected.
- **Search cost:** cloud search scans keys under the folder and stops after 50,000 keys or 200 hits. For very large buckets, put a search index behind the same route.
- **Authentication:** none by default. Add it where marked: a FastAPI dependency (`app/main.py`), `.RequireAuthorization()` on the route group (`FileEndpoints.cs`), or Spring Security on `/api/**`. The front-end sends headers you choose: `new HttpFileProvider({ baseUrl, headers: { Authorization: 'Bearer …' } })`.

## Try it with the demos

Start any backend on port 8081, then open a demo with `?api=`, for example
`http://localhost:5173/?api=http://localhost:8081/api/files`.
`sample-files/` holds a few files for the local provider.
