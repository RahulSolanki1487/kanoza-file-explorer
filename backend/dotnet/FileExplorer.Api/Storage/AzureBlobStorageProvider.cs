using Azure;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;

namespace FileExplorer.Api.Storage;

/// <summary>Needs the Storage Blob Data Reader role. Blob "folders" are virtual prefixes.</summary>
public sealed class AzureBlobStorageProvider(BlobContainerClient container, int pageSize = 100, int scanLimit = 50_000) : IStorageProvider
{
    public async Task<ListPage> ListAsync(string path, string? token, CancellationToken ct)
    {
        var prefix = PathNormalizer.PrefixFor(path);
        var pages = container.GetBlobsByHierarchyAsync(BlobTraits.None, BlobStates.None, delimiter: "/", prefix: prefix, cancellationToken: ct).AsPages(token, pageSize);
        await foreach (var page in pages.WithCancellation(ct))
        {
            var items = new List<FileItem>();
            foreach (var entry in page.Values)
            {
                if (entry.IsPrefix) items.Add(new FileItem(entry.Prefix[prefix.Length..].TrimEnd('/'), entry.Prefix.TrimEnd('/'), true));
                else if (entry.Blob.Name != prefix) items.Add(ToItem(entry.Blob));
            }
            return new ListPage(items, string.IsNullOrEmpty(page.ContinuationToken) ? null : page.ContinuationToken);
        }
        return new ListPage([]);
    }

    public async Task<IReadOnlyList<FileItem>> SearchAsync(string query, string path, int limit, CancellationToken ct)
    {
        var found = new List<FileItem>();
        var scanned = 0;
        await foreach (var blob in container.GetBlobsAsync(BlobTraits.None, BlobStates.None, prefix: PathNormalizer.PrefixFor(path), cancellationToken: ct))
        {
            if (++scanned > scanLimit) break;
            if (!blob.Name[(blob.Name.LastIndexOf('/') + 1)..].Contains(query, StringComparison.OrdinalIgnoreCase)) continue;
            found.Add(ToItem(blob));
            if (found.Count >= limit) break;
        }
        return found;
    }

    public async Task<FileItem> GetMetadataAsync(string path, CancellationToken ct)
    {
        var name = PathNormalizer.Normalize(path);
        try
        {
            BlobProperties p = (await container.GetBlobClient(name).GetPropertiesAsync(cancellationToken: ct)).Value;
            var meta = new Dictionary<string, string> { ["ETag"] = p.ETag.ToString().Trim('"') };
            if (p.AccessTier is not null) meta["Storage tier"] = p.AccessTier;
            foreach (var kv in p.Metadata) meta[kv.Key] = kv.Value;
            return new FileItem(name[(name.LastIndexOf('/') + 1)..], name, false, p.ContentLength, p.LastModified, p.CreatedOn, p.ContentType, meta);
        }
        catch (RequestFailedException e) when (e.Status == 404)
        {
            throw new NotFoundException(path);
        }
    }

    private static FileItem ToItem(BlobItem b)
    {
        var meta = new Dictionary<string, string>();
        if (b.Properties.AccessTier is not null) meta["Storage tier"] = b.Properties.AccessTier.Value.ToString();
        if (b.Properties.ETag is not null) meta["ETag"] = b.Properties.ETag.Value.ToString().Trim('"');
        return new FileItem(b.Name[(b.Name.LastIndexOf('/') + 1)..], b.Name, false, b.Properties.ContentLength,
            b.Properties.LastModified, b.Properties.CreatedOn, b.Properties.ContentType, meta);
    }
}
