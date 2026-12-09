package com.kanoza.fileexplorer.storage;

import com.kanoza.fileexplorer.FileItem;
import com.kanoza.fileexplorer.ListPage;
import com.kanoza.fileexplorer.NotFoundException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectResponse;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Request;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Response;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.model.S3Object;

/** Needs s3:ListBucket and s3:GetObject only. S3 "folders" are key prefixes ending in "/". */
public class S3StorageProvider implements StorageProvider {
    private final S3Client s3;
    private final String bucket;
    private final int pageSize;
    private final int scanLimit;

    public S3StorageProvider(S3Client s3, String bucket, int pageSize, int scanLimit) {
        this.s3 = s3;
        this.bucket = bucket;
        this.pageSize = pageSize;
        this.scanLimit = scanLimit;
    }

    @Override
    public ListPage list(String path, String token) {
        String prefix = PathNormalizer.prefixFor(path);
        ListObjectsV2Response res = s3.listObjectsV2(ListObjectsV2Request.builder()
                .bucket(bucket).prefix(prefix).delimiter("/").maxKeys(pageSize).continuationToken(token).build());
        List<FileItem> items = new ArrayList<>();
        res.commonPrefixes().forEach(p -> items.add(FileItem.folder(
                p.prefix().substring(prefix.length()).replaceAll("/$", ""), p.prefix().replaceAll("/$", ""))));
        for (S3Object o : res.contents()) {
            if (!o.key().equals(prefix)) items.add(toItem(o));
        }
        return new ListPage(items, Boolean.TRUE.equals(res.isTruncated()) ? res.nextContinuationToken() : null);
    }

    @Override
    public List<FileItem> search(String query, String path, int limit) {
        String needle = query.toLowerCase();
        List<FileItem> found = new ArrayList<>();
        int scanned = 0;
        String token = null;
        do {
            ListObjectsV2Response res = s3.listObjectsV2(ListObjectsV2Request.builder()
                    .bucket(bucket).prefix(PathNormalizer.prefixFor(path)).continuationToken(token).build());
            for (S3Object o : res.contents()) {
                if (++scanned > scanLimit) return found;
                if (!PathNormalizer.baseName(o.key()).toLowerCase().contains(needle)) continue;
                found.add(toItem(o));
                if (found.size() >= limit) return found;
            }
            token = Boolean.TRUE.equals(res.isTruncated()) ? res.nextContinuationToken() : null;
        } while (token != null);
        return found;
    }

    @Override
    public FileItem metadata(String path) {
        String key = PathNormalizer.normalize(path);
        try {
            HeadObjectResponse head = s3.headObject(HeadObjectRequest.builder().bucket(bucket).key(key).build());
            Map<String, String> meta = new LinkedHashMap<>();
            meta.put("ETag", head.eTag().replace("\"", ""));
            meta.put("Storage class", head.storageClassAsString() == null ? "STANDARD" : head.storageClassAsString());
            meta.putAll(head.metadata());
            return new FileItem(PathNormalizer.baseName(key), key, false, head.contentLength(), head.lastModified(), null, head.contentType(), meta);
        } catch (NoSuchKeyException e) {
            throw new NotFoundException(path);
        } catch (S3Exception e) {
            if (e.statusCode() == 404) throw new NotFoundException(path);
            throw e;
        }
    }

    private static FileItem toItem(S3Object o) {
        Map<String, String> meta = new LinkedHashMap<>();
        meta.put("ETag", o.eTag().replace("\"", ""));
        if (o.storageClassAsString() != null) meta.put("Storage class", o.storageClassAsString());
        String type = ContentTypes.guess(o.key());
        return new FileItem(PathNormalizer.baseName(o.key()), o.key(), false, o.size(), o.lastModified(), null, type, meta);
    }
}
