using Amazon.S3;
using Azure.Storage.Blobs;

namespace FileExplorer.Api.Storage;

public static class StorageRegistration
{
    /// <summary>Open/closed: register a new storage service by adding an entry here.</summary>
    public static readonly IReadOnlyDictionary<string, Func<StorageOptions, IStorageProvider>> Factories =
        new Dictionary<string, Func<StorageOptions, IStorageProvider>>(StringComparer.OrdinalIgnoreCase)
        {
            ["local"] = o => new LocalStorageProvider(o.LocalRoot, o.PageSize),
            ["azure"] = o => new AzureBlobStorageProvider(new BlobContainerClient(o.AzureConnectionString, o.AzureContainer), o.PageSize),
            ["s3"] = o => new S3StorageProvider(
                new AmazonS3Client(new AmazonS3Config
                {
                    RegionEndpoint = o.S3Region is null ? null : Amazon.RegionEndpoint.GetBySystemName(o.S3Region),
                    ServiceURL = o.S3ServiceUrl,
                    ForcePathStyle = o.S3ServiceUrl is not null,
                }), o.S3Bucket, o.PageSize),
        };

    public static IStorageProvider Create(StorageOptions options) =>
        Factories.TryGetValue(options.Provider, out var factory)
            ? factory(options)
            : throw new InvalidOperationException($"Unknown Storage:Provider '{options.Provider}'. Use one of: {string.Join(", ", Factories.Keys)}");
}
