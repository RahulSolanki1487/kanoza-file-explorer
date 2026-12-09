package com.kanoza.fileexplorer.storage;

import com.azure.core.exception.HttpResponseException;
import com.azure.core.http.rest.PagedResponse;
import com.azure.storage.blob.BlobContainerClient;
import com.azure.storage.blob.models.BlobItem;
import com.azure.storage.blob.models.BlobProperties;
import com.azure.storage.blob.models.ListBlobsOptions;
import com.kanoza.fileexplorer.FileItem;
import com.kanoza.fileexplorer.ListPage;
import com.kanoza.fileexplorer.NotFoundException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Needs the Storage Blob Data Reader role. Blob "folders" are virtual prefixes. */
public class AzureBlobStorageProvider implements StorageProvider {
    private final BlobContainerClient container;
    private final int pageSize;
    private final int scanLimit;

    public AzureBlobStorageProvider(BlobContainerClient container, int pageSize, int scanLimit) {
        this.container = container;
        this.pageSize = pageSize;
        this.scanLimit = scanLimit;
    }

    @Override
    public ListPage list(String path, String token) {
        String prefix = PathNormalizer.prefixFor(path);
        ListBlobsOptions options = new ListBlobsOptions().setPrefix(prefix).setMaxResultsPerPage(pageSize);
        var pages = container.listBlobsByHierarchy("/", options, Duration.ofSeconds(30)).iterableByPage(token).iterator();
        if (!pages.hasNext()) return new ListPage(List.of(), null);
        PagedResponse<BlobItem> page = pages.next();
        List<FileItem> items = new ArrayList<>();
        for (BlobItem b : page.getValue()) {
            if (Boolean.TRUE.equals(b.isPrefix())) {
                items.add(FileItem.folder(b.getName().substring(prefix.length()).replaceAll("/$", ""), b.getName().replaceAll("/$", "")));
            } else if (!b.getName().equals(prefix)) {
                items.add(toItem(b));
            }
        }
        String next = page.getContinuationToken();
        return new ListPage(items, next == null || next.isEmpty() ? null : next);
    }

    @Override
    public List<FileItem> search(String query, String path, int limit) {
        String needle = query.toLowerCase();
        List<FileItem> found = new ArrayList<>();
        int scanned = 0;
        for (BlobItem b : container.listBlobs(new ListBlobsOptions().setPrefix(PathNormalizer.prefixFor(path)), Duration.ofSeconds(60))) {
            if (++scanned > scanLimit) break;
            if (!PathNormalizer.baseName(b.getName()).toLowerCase().contains(needle)) continue;
            found.add(toItem(b));
            if (found.size() >= limit) break;
        }
        return found;
    }

    @Override
    public FileItem metadata(String path) {
        String name = PathNormalizer.normalize(path);
        try {
            BlobProperties p = container.getBlobClient(name).getProperties();
            Map<String, String> meta = new LinkedHashMap<>();
            meta.put("ETag", p.getETag().replace("\"", ""));
            if (p.getAccessTier() != null) meta.put("Storage tier", p.getAccessTier().toString());
            if (p.getMetadata() != null) meta.putAll(p.getMetadata());
            return new FileItem(PathNormalizer.baseName(name), name, false, p.getBlobSize(),
                    p.getLastModified() == null ? null : p.getLastModified().toInstant(),
                    p.getCreationTime() == null ? null : p.getCreationTime().toInstant(), p.getContentType(), meta);
        } catch (HttpResponseException e) {
            if (e.getResponse() != null && e.getResponse().getStatusCode() == 404) throw new NotFoundException(path);
            throw e;
        }
    }

    private static FileItem toItem(BlobItem b) {
        var props = b.getProperties();
        Map<String, String> meta = new LinkedHashMap<>();
        if (props.getAccessTier() != null) meta.put("Storage tier", props.getAccessTier().toString());
        if (props.getETag() != null) meta.put("ETag", props.getETag().replace("\"", ""));
        return new FileItem(PathNormalizer.baseName(b.getName()), b.getName(), false, props.getContentLength(),
                props.getLastModified() == null ? null : props.getLastModified().toInstant(),
                props.getCreationTime() == null ? null : props.getCreationTime().toInstant(), props.getContentType(), meta);
    }
}
