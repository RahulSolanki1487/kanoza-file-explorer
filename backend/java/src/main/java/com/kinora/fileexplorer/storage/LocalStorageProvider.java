package com.kinora.fileexplorer.storage;

import com.kinora.fileexplorer.FileItem;
import com.kinora.fileexplorer.InvalidPathException;
import com.kinora.fileexplorer.ListPage;
import com.kinora.fileexplorer.NotFoundException;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

public class LocalStorageProvider implements StorageProvider {
    private final Path root;
    private final int pageSize;
    private final int scanLimit;

    public LocalStorageProvider(Path root, int pageSize, int scanLimit) {
        try {
            this.root = root.toRealPath();
        } catch (IOException e) {
            throw new UncheckedIOException("Storage root not found: " + root, e);
        }
        this.pageSize = pageSize;
        this.scanLimit = scanLimit;
    }

    @Override
    public ListPage list(String path, String token) {
        Path folder = resolve(path);
        if (!Files.isDirectory(folder)) throw new NotFoundException(path);
        List<Path> entries;
        try (Stream<Path> s = Files.list(folder)) {
            entries = s.sorted(Comparator.comparing((Path p) -> !Files.isDirectory(p))
                    .thenComparing(p -> p.getFileName().toString().toLowerCase())).toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        int start = token != null && token.matches("\\d+") ? Integer.parseInt(token) : 0;
        int end = start + pageSize;
        List<FileItem> items = entries.stream().skip(start).limit(pageSize).map(this::toItem).toList();
        return new ListPage(items, end < entries.size() ? String.valueOf(end) : null);
    }

    @Override
    public List<FileItem> search(String query, String path, int limit) {
        Path folder = resolve(path);
        if (!Files.isDirectory(folder)) throw new NotFoundException(path);
        String needle = query.toLowerCase();
        try (Stream<Path> s = Files.walk(folder)) {
            return s.skip(1).limit(scanLimit)
                    .filter(p -> p.getFileName().toString().toLowerCase().contains(needle))
                    .limit(limit).map(this::toItem).toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public FileItem metadata(String path) {
        Path target = resolve(path);
        if (!Files.exists(target)) throw new NotFoundException(path);
        return toItem(target);
    }

    /** Resolves inside the root; ".." is rejected by the normalizer and symlinks that leave the root are rejected here. */
    private Path resolve(String path) {
        Path full = root.resolve(PathNormalizer.normalize(path)).normalize();
        try {
            Path real = Files.exists(full) ? full.toRealPath() : full;
            if (!real.startsWith(root)) throw new InvalidPathException("Path is outside the storage root");
            return real;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private FileItem toItem(Path p) {
        try {
            BasicFileAttributes a = Files.readAttributes(p, BasicFileAttributes.class);
            String rel = root.relativize(p).toString().replace('\\', '/');
            String name = p.getFileName().toString();
            if (a.isDirectory()) {
                return new FileItem(name, rel, true, null, a.lastModifiedTime().toInstant(), a.creationTime().toInstant(), null, null);
            }
            String type = ContentTypes.guess(name);
            return new FileItem(name, rel, false, a.size(), a.lastModifiedTime().toInstant(), a.creationTime().toInstant(), type, null);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
