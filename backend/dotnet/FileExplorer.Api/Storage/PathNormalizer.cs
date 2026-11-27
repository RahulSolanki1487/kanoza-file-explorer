namespace FileExplorer.Api.Storage;

public static class PathNormalizer
{
    /// <summary>"" is the root. Uses '/' with no leading or trailing slash; rejects "..", backslashes and NUL.</summary>
    public static string Normalize(string? path)
    {
        if (string.IsNullOrEmpty(path)) return "";
        if (path.Contains('\\') || path.Contains('\0')) throw new InvalidPathException("Invalid path");
        var parts = path.Split('/', StringSplitOptions.RemoveEmptyEntries).Where(p => p != ".").ToArray();
        if (parts.Contains("..")) throw new InvalidPathException("Invalid path");
        return string.Join('/', parts);
    }

    /// <summary>Object-store key prefix for a folder: "" or "a/b/".</summary>
    public static string PrefixFor(string? path)
    {
        var p = Normalize(path);
        return p.Length == 0 ? "" : p + "/";
    }
}
