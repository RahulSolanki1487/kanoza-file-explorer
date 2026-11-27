using Amazon.S3;
using Amazon.S3.Model;
using Azure;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using FileExplorer.Api.Storage;
using NSubstitute;

namespace FileExplorer.Api.Tests;

public class ProviderTests
{
    [Theory]
    [InlineData("", "")]
    [InlineData("/a//b/", "a/b")]
    [InlineData("./a", "a")]
    public void Normalizer_cleans_paths(string input, string expected) => Assert.Equal(expected, PathNormalizer.Normalize(input));

    [Fact]
    public void Normalizer_builds_prefixes() => Assert.Equal("a/b/", PathNormalizer.PrefixFor("a/b"));

    [Fact]
    public async Task Local_pages_with_continuation_token()
    {
        var root = Directory.CreateTempSubdirectory("kfe").FullName;
        foreach (var n in new[] { "a", "b", "c" }) File.WriteAllText(Path.Combine(root, n + ".txt"), n);
        var p = new LocalStorageProvider(root, pageSize: 2);
        var first = await p.ListAsync("", null, default);
        Assert.Equal(2, first.Items.Count);
        Assert.Equal("2", first.NextToken);
        var second = await p.ListAsync("", first.NextToken, default);
        Assert.Equal(["c.txt"], second.Items.Select(i => i.Name));
        Assert.Null(second.NextToken);
    }

    [Fact]
    public async Task Local_rejects_symlink_leaving_the_root()
    {
        var root = Directory.CreateTempSubdirectory("kfe").FullName;
        var outside = Directory.CreateTempSubdirectory("outside").FullName;
        try { Directory.CreateSymbolicLink(Path.Combine(root, "link"), outside); }
        catch (Exception) { return; } // symlinks need privileges on some machines
        await Assert.ThrowsAsync<InvalidPathException>(() => new LocalStorageProvider(root).ListAsync("link", null, default));
    }

    [Fact]
    public async Task S3_maps_prefixes_objects_and_continuation()
    {
        var s3 = Substitute.For<IAmazonS3>();
        s3.ListObjectsV2Async(Arg.Is<ListObjectsV2Request>(r => r.Prefix == "docs/" && r.Delimiter == "/" && r.MaxKeys == 2), Arg.Any<CancellationToken>())
            .Returns(new ListObjectsV2Response
            {
                CommonPrefixes = ["docs/archive/"],
                S3Objects = [new S3Object { Key = "docs/", Size = 0, ETag = "\"p\"" }, new S3Object { Key = "docs/a.txt", Size = 4, ETag = "\"e1\"", StorageClass = S3StorageClass.Standard, LastModified = DateTime.UtcNow }],
                IsTruncated = true, NextContinuationToken = "tok",
            });
        var page = await new S3StorageProvider(s3, "bucket", 2).ListAsync("docs", null, default);
        Assert.Equal([("archive", true), ("a.txt", false)], page.Items.Select(i => (i.Name, i.IsFolder)));
        Assert.Equal("tok", page.NextToken);
        Assert.Equal("e1", page.Items[1].Metadata!["ETag"]);
    }

    [Fact]
    public async Task S3_search_filters_by_file_name_and_caps()
    {
        var s3 = Substitute.For<IAmazonS3>();
        s3.ListObjectsV2Async(Arg.Any<ListObjectsV2Request>(), Arg.Any<CancellationToken>()).Returns(new ListObjectsV2Response
        { S3Objects = [new S3Object { Key = "x/old.zip", ETag = "\"1\"" }, new S3Object { Key = "x/older.zip", ETag = "\"2\"" }, new S3Object { Key = "old/new.txt", ETag = "\"3\"" }] });
        var hits = await new S3StorageProvider(s3, "b").SearchAsync("old", "", 1, default);
        Assert.Equal(["x/old.zip"], hits.Select(h => h.Path));
    }

    [Fact]
    public async Task Azure_maps_blobs_and_virtual_folders()
    {
        var items = new[]
        {
            BlobsModelFactory.BlobHierarchyItem("docs/archive/", null),
            BlobsModelFactory.BlobHierarchyItem(null, BlobsModelFactory.BlobItem("docs/a.txt", properties: BlobsModelFactory.BlobItemProperties(true, contentLength: 3, accessTier: AccessTier.Hot, eTag: new ETag("\"e1\"")))),
        };
        var container = Substitute.For<BlobContainerClient>();
        container.GetBlobsByHierarchyAsync(Arg.Any<BlobTraits>(), Arg.Any<BlobStates>(), "/", "docs/", Arg.Any<CancellationToken>())
            .Returns(AsyncPageable<BlobHierarchyItem>.FromPages([Page<BlobHierarchyItem>.FromValues(items, "next1", Substitute.For<Response>())]));
        var page = await new AzureBlobStorageProvider(container).ListAsync("docs", null, default);
        Assert.Equal([("archive", true), ("a.txt", false)], page.Items.Select(i => (i.Name, i.IsFolder)));
        Assert.Equal("next1", page.NextToken);
        Assert.Equal("Hot", page.Items[1].Metadata!["Storage tier"]);
    }

    [Fact]
    public void Registry_rejects_unknown_provider() =>
        Assert.Throws<InvalidOperationException>(() => StorageRegistration.Create(new StorageOptions { Provider = "ftp" }));
}
