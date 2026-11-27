namespace FileExplorer.Api;

/// <summary>Bound from the "Storage" configuration section (appsettings.json or STORAGE__* environment variables).</summary>
public sealed class StorageOptions
{
    public string Provider { get; set; } = "local";          // local | azure | s3
    public string LocalRoot { get; set; } = "./sample-files";
    public string AzureConnectionString { get; set; } = "";
    public string AzureContainer { get; set; } = "";
    public string S3Bucket { get; set; } = "";
    public string? S3Region { get; set; }
    public string? S3ServiceUrl { get; set; }                // e.g. MinIO
    public int PageSize { get; set; } = 100;
    public int SearchLimit { get; set; } = 200;
    public string[] CorsOrigins { get; set; } = ["http://localhost:5173", "http://localhost:4200"];
}
