using Microsoft.AspNetCore.StaticFiles;

namespace FileExplorer.Api.Storage;

public sealed class LocalStorageProvider(string root, int pageSize = 100, int scanLimit = 50_000) : IStorageProvider
{
    private static readonly FileExtensionContentTypeProvider ContentTypes = new();
    private readonly string _root = Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar);

    public Task<ListPage> ListAsync(string path, string? token, CancellationToken ct)
    {
        var folder = Resolve(path);
        if (!Directory.Exists(folder)) throw new NotFoundException(path);
        var entries = new DirectoryInfo(folder).EnumerateFileSystemInfos()
            .OrderBy(e => e is not DirectoryInfo).ThenBy(e => e.Name, StringComparer.OrdinalIgnoreCase).ToList();
        var start = int.TryParse(token, out var s) && s > 0 ? s : 0;
        var end = start + pageSize;
        var items = entries.Skip(start).Take(pageSize).Select(ToItem).ToList();
        return Task.FromResult(new ListPage(items, end < entries.Count ? end.ToString() : null));
    }

    public Task<IReadOnlyList<FileItem>> SearchAsync(string query, string path, int limit, CancellationToken ct)
    {
        var folder = Resolve(path);
        if (!Directory.Exists(folder)) throw new NotFoundException(path);
        var found = new List<FileItem>();
        var scanned = 0;
        foreach (var e in new DirectoryInfo(folder).EnumerateFileSystemInfos("*", new EnumerationOptions { RecurseSubdirectories = true, IgnoreInaccessible = true }))
        {
            ct.ThrowIfCancellationRequested();
            if (++scanned > scanLimit) break;
            if (!e.Name.Contains(query, StringComparison.OrdinalIgnoreCase)) continue;
            found.Add(ToItem(e));
            if (found.Count >= limit) break;
        }
        return Task.FromResult<IReadOnlyList<FileItem>>(found);
    }

    public Task<FileItem> GetMetadataAsync(string path, CancellationToken ct)
    {
        var full = Resolve(path);
        FileSystemInfo info = Directory.Exists(full) ? new DirectoryInfo(full) : new FileInfo(full);
        if (!info.Exists) throw new NotFoundException(path);
        return Task.FromResult(ToItem(info));
    }

    /// <summary>Resolves inside the root. ".." is rejected by the normalizer; symlinks that leave the root are rejected here.</summary>
    private string Resolve(string path)
    {
        var full = Path.GetFullPath(Path.Combine(_root, PathNormalizer.Normalize(path)));
        if (!IsInsideRoot(full)) throw new InvalidPathException("Path is outside the storage root");
        var target = Directory.Exists(full) ? new DirectoryInfo(full).ResolveLinkTarget(true) : File.Exists(full) ? new FileInfo(full).ResolveLinkTarget(true) : null;
        if (target is not null && !IsInsideRoot(target.FullName)) throw new InvalidPathException("Path is outside the storage root");
        return full;
    }

    private bool IsInsideRoot(string full) =>
        full.Equals(_root, StringComparison.OrdinalIgnoreCase) || full.StartsWith(_root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);

    private FileItem ToItem(FileSystemInfo e)
    {
        var isDir = e is DirectoryInfo;
        ContentTypes.TryGetContentType(e.Name, out var type);
        return new FileItem(e.Name, Path.GetRelativePath(_root, e.FullName).Replace('\\', '/'), isDir,
            isDir ? null : ((FileInfo)e).Length, e.LastWriteTimeUtc, e.CreationTimeUtc, isDir ? null : type);
    }
}
