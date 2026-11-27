using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.AspNetCore.StaticFiles;

namespace FileExplorer.Api.Storage;

/// <summary>Needs s3:ListBucket and s3:GetObject only. S3 "folders" are key prefixes ending in "/".</summary>
public sealed class S3StorageProvider(IAmazonS3 s3, string bucket, int pageSize = 100, int scanLimit = 50_000) : IStorageProvider
{
    private static readonly FileExtensionContentTypeProvider ContentTypes = new();

    public async Task<ListPage> ListAsync(string path, string? token, CancellationToken ct)
    {
        var prefix = PathNormalizer.PrefixFor(path);
        var res = await s3.ListObjectsV2Async(new ListObjectsV2Request
        { BucketName = bucket, Prefix = prefix, Delimiter = "/", MaxKeys = pageSize, ContinuationToken = token }, ct);
        var items = new List<FileItem>();
        foreach (var p in res.CommonPrefixes ?? [])
            items.Add(new FileItem(p[prefix.Length..].TrimEnd('/'), p.TrimEnd('/'), true));
        foreach (var o in res.S3Objects ?? [])
            if (o.Key != prefix) items.Add(ToItem(o));
        return new ListPage(items, res.IsTruncated == true ? res.NextContinuationToken : null);
    }

    public async Task<IReadOnlyList<FileItem>> SearchAsync(string query, string path, int limit, CancellationToken ct)
    {
        var found = new List<FileItem>();
        var scanned = 0;
        string? token = null;
        do
        {
            var res = await s3.ListObjectsV2Async(new ListObjectsV2Request
            { BucketName = bucket, Prefix = PathNormalizer.PrefixFor(path), ContinuationToken = token }, ct);
            foreach (var o in res.S3Objects ?? [])
            {
                if (++scanned > scanLimit) return found;
                if (!o.Key[(o.Key.LastIndexOf('/') + 1)..].Contains(query, StringComparison.OrdinalIgnoreCase)) continue;
                found.Add(ToItem(o));
                if (found.Count >= limit) return found;
            }
            token = res.IsTruncated == true ? res.NextContinuationToken : null;
        } while (token is not null);
        return found;
    }

    public async Task<FileItem> GetMetadataAsync(string path, CancellationToken ct)
    {
        var key = PathNormalizer.Normalize(path);
        try
        {
            var head = await s3.GetObjectMetadataAsync(bucket, key, ct);
            var meta = new Dictionary<string, string>
            {
                ["ETag"] = head.ETag.Trim('"'),
                ["Storage class"] = head.StorageClass?.Value ?? "STANDARD",
            };
            foreach (var k in head.Metadata.Keys) meta[k.Replace("x-amz-meta-", "")] = head.Metadata[k];
            return new FileItem(key[(key.LastIndexOf('/') + 1)..], key, false, head.ContentLength, head.LastModified, null, head.Headers.ContentType, meta);
        }
        catch (AmazonS3Exception e) when (e.StatusCode == System.Net.HttpStatusCode.NotFound)
        {
            throw new NotFoundException(path);
        }
    }

    private static FileItem ToItem(S3Object o)
    {
        ContentTypes.TryGetContentType(o.Key, out var type);
        var meta = new Dictionary<string, string> { ["ETag"] = o.ETag.Trim('"') };
        if (o.StorageClass is not null) meta["Storage class"] = o.StorageClass.Value;
        return new FileItem(o.Key[(o.Key.LastIndexOf('/') + 1)..], o.Key, false, o.Size, o.LastModified, null, type, meta);
    }
}
