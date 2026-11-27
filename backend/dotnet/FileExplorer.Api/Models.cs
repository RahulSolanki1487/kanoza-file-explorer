namespace FileExplorer.Api;

/// <summary>One file or folder. Mirrors the TypeScript FileItem; null members are omitted from the JSON.</summary>
public sealed record FileItem(
    string Name,
    string Path,
    bool IsFolder,
    long? Size = null,
    DateTimeOffset? Modified = null,
    DateTimeOffset? Created = null,
    string? ContentType = null,
    Dictionary<string, string>? Metadata = null);

public sealed record ListPage(IReadOnlyList<FileItem> Items, string? NextToken = null);

public sealed record ListResponse(string Path, IReadOnlyList<FileItem> Items, string? NextToken = null);

/// <summary>The requested path is malformed or escapes the storage root (HTTP 400).</summary>
public sealed class InvalidPathException(string message) : Exception(message);

/// <summary>The requested file or folder does not exist (HTTP 404).</summary>
public sealed class NotFoundException(string path) : Exception($"Not found: {path}");

public sealed record ErrorBody(string Error);
