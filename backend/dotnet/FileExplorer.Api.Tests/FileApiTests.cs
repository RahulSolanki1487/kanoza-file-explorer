using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace FileExplorer.Api.Tests;

public sealed class FileApiTests : IClassFixture<FileApiTests.Factory>, IDisposable
{
    public sealed class Factory : WebApplicationFactory<Program>
    {
        public string Root { get; } = Directory.CreateTempSubdirectory("kfe").FullName;

        public Factory()
        {
            Directory.CreateDirectory(Path.Combine(Root, "docs", "archive"));
            File.WriteAllBytes(Path.Combine(Root, "docs", "report.pdf"), new byte[100]);
            File.WriteAllBytes(Path.Combine(Root, "docs", "archive", "old.zip"), [1]);
            File.WriteAllText(Path.Combine(Root, "readme.md"), "hi");
        }

        protected override void ConfigureWebHost(IWebHostBuilder builder) =>
            builder.ConfigureAppConfiguration((_, c) => c.AddInMemoryCollection(new Dictionary<string, string?>
            { ["Storage:Provider"] = "local", ["Storage:LocalRoot"] = Root, ["Storage:PageSize"] = "2" }));
    }

    private readonly HttpClient _client;
    public FileApiTests(Factory factory) => _client = factory.CreateClient();
    public void Dispose() => _client.Dispose();

    private async Task<JsonElement> Get(string url) => await _client.GetFromJsonAsync<JsonElement>(url);

    [Fact]
    public async Task Lists_folders_first_with_contract_shape()
    {
        var body = await Get("/api/files");
        var items = body.GetProperty("items");
        Assert.Equal(["docs", "readme.md"], items.EnumerateArray().Select(i => i.GetProperty("name").GetString()));
        Assert.True(items[0].GetProperty("isFolder").GetBoolean());
        Assert.False(items[0].TryGetProperty("size", out _));          // null members are omitted
        Assert.Equal(2, items[1].GetProperty("size").GetInt64());
        Assert.Equal("text/markdown", items[1].GetProperty("contentType").GetString());
        Assert.False(body.TryGetProperty("nextToken", out _));
    }

    [Fact]
    public async Task Pages_with_next_token()
    {
        var first = await Get("/api/files?path=docs");                  // archive, report.pdf  (page size 2)
        Assert.Equal(2, first.GetProperty("items").GetArrayLength());
        Assert.False(first.TryGetProperty("nextToken", out _));

        var root = await Get("/api/files");                              // 2 entries exactly -> no token
        Assert.False(root.TryGetProperty("nextToken", out _));
    }

    [Fact]
    public async Task Search_is_recursive_and_case_insensitive()
    {
        var body = await Get("/api/files/search?q=OLD");
        Assert.Equal(["docs/archive/old.zip"], body.GetProperty("items").EnumerateArray().Select(i => i.GetProperty("path").GetString()));
    }

    [Fact]
    public async Task Metadata_and_not_found()
    {
        var meta = await Get("/api/files/metadata?path=docs/report.pdf");
        Assert.Equal("application/pdf", meta.GetProperty("contentType").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/files/metadata?path=nope.txt")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/files?path=docs/report.pdf")).StatusCode);
    }

    [Theory]
    [InlineData("../")]
    [InlineData("docs/../../etc")]
    [InlineData("..")]
    [InlineData("a%5C..%5Cb")]
    public async Task Path_traversal_is_rejected(string path)
    {
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.GetAsync($"/api/files?path={path}")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.GetAsync($"/api/files/metadata?path={path}")).StatusCode);
    }

    [Fact]
    public async Task Api_is_read_only()
    {
        foreach (var method in new[] { HttpMethod.Post, HttpMethod.Put, HttpMethod.Delete, HttpMethod.Patch })
            Assert.Equal(HttpStatusCode.MethodNotAllowed, (await _client.SendAsync(new HttpRequestMessage(method, "/api/files"))).StatusCode);
    }
}
