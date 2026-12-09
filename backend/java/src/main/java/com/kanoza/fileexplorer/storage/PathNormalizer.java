package com.kanoza.fileexplorer.storage;

import com.kanoza.fileexplorer.InvalidPathException;
import java.util.Arrays;
import java.util.List;

public final class PathNormalizer {
    private PathNormalizer() {}

    /** "" is the root. Uses '/' with no leading or trailing slash; rejects "..", backslashes and NUL. */
    public static String normalize(String path) {
        if (path == null || path.isEmpty()) return "";
        if (path.indexOf('\\') >= 0 || path.indexOf('\0') >= 0) throw new InvalidPathException("Invalid path");
        List<String> parts = Arrays.stream(path.split("/")).filter(p -> !p.isEmpty() && !p.equals(".")).toList();
        if (parts.contains("..")) throw new InvalidPathException("Invalid path");
        return String.join("/", parts);
    }

    /** Object-store key prefix for a folder: "" or "a/b/". */
    public static String prefixFor(String path) {
        String p = normalize(path);
        return p.isEmpty() ? "" : p + "/";
    }

    public static String baseName(String key) {
        return key.substring(key.lastIndexOf('/') + 1);
    }
}
