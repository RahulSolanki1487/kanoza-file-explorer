namespace FileExplorer.Api.Storage;

/// <summary>Read-only storage abstraction. There are deliberately no write members.</summary>
public interface IStorageProvider
{
    Task<ListPage> ListAsync(string path, string? token, CancellationToken ct);
    Task<IReadOnlyList<FileItem>> SearchAsync(string query, string path, int limit, CancellationToken ct);
    Task<FileItem> GetMetadataAsync(string path, CancellationToken ct);
}
