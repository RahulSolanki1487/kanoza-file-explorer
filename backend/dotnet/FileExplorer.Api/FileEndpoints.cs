using FileExplorer.Api.Storage;
using Microsoft.Extensions.Options;

namespace FileExplorer.Api;

public static class FileEndpoints
{
    /// <summary>Read-only routes. Add authentication with .RequireAuthorization() on the group.</summary>
    public static void MapFileEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/files");

        group.MapGet("", async (string? path, string? token, IStorageProvider storage, CancellationToken ct) =>
        {
            var page = await storage.ListAsync(path ?? "", token, ct);
            return Results.Ok(new ListResponse(path ?? "", page.Items, page.NextToken));
        });

        group.MapGet("/search", async (string q, string? path, IStorageProvider storage, IOptions<StorageOptions> options, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(q)) throw new InvalidPathException("Query 'q' is required");
            var items = await storage.SearchAsync(q, path ?? "", options.Value.SearchLimit, ct);
            return Results.Ok(new ListResponse(path ?? "", items));
        });

        group.MapGet("/metadata", async (string path, IStorageProvider storage, CancellationToken ct) =>
            Results.Ok(await storage.GetMetadataAsync(path, ct)));
    }
}
