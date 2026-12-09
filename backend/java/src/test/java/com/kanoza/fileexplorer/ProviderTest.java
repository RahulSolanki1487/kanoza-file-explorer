package com.kanoza.fileexplorer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.azure.core.http.HttpHeaders;
import com.azure.core.http.rest.PagedIterable;
import com.azure.core.http.rest.PagedResponse;
import com.azure.core.http.rest.PagedResponseBase;
import com.azure.storage.blob.BlobContainerClient;
import com.azure.storage.blob.models.AccessTier;
import com.azure.storage.blob.models.BlobItem;
import com.azure.storage.blob.models.BlobItemProperties;
import com.kanoza.fileexplorer.storage.AzureBlobStorageProvider;
import com.kanoza.fileexplorer.storage.LocalStorageProvider;
import com.kanoza.fileexplorer.storage.PathNormalizer;
import com.kanoza.fileexplorer.storage.S3StorageProvider;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.CommonPrefix;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Request;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Response;
import software.amazon.awssdk.services.s3.model.S3Object;

class ProviderTest {
    @Test
    void normalizerCleansPathsAndRejectsTraversal() {
        assertEquals("a/b", PathNormalizer.normalize("/a//b/"));
        assertEquals("a", PathNormalizer.normalize("./a"));
        assertEquals("a/b/", PathNormalizer.prefixFor("a/b"));
        assertThrows(InvalidPathException.class, () -> PathNormalizer.normalize("a/../b"));
        assertThrows(InvalidPathException.class, () -> PathNormalizer.normalize("a\\b"));
    }

    @Test
    void localPagesWithContinuationToken() throws IOException {
        Path root = Files.createTempDirectory("kfe");
        for (String n : List.of("a", "b", "c")) Files.writeString(root.resolve(n + ".txt"), n);
        var p = new LocalStorageProvider(root, 2, 1000);
        ListPage first = p.list("", null);
        assertEquals(2, first.items().size());
        assertEquals("2", first.nextToken());
        ListPage second = p.list("", first.nextToken());
        assertEquals(List.of("c.txt"), second.items().stream().map(FileItem::name).toList());
        assertNull(second.nextToken());
    }

    @Test
    void localRejectsSymlinkLeavingTheRoot() throws IOException {
        Path root = Files.createTempDirectory("kfe");
        Path outside = Files.createTempDirectory("outside");
        try {
            Files.createSymbolicLink(root.resolve("link"), outside);
        } catch (UnsupportedOperationException | IOException | SecurityException e) {
            return; // symlinks need privileges on some machines
        }
        assertThrows(InvalidPathException.class, () -> new LocalStorageProvider(root, 10, 100).list("link", null));
    }

    @Test
    void s3MapsPrefixesObjectsAndContinuation() {
        S3Client s3 = mock(S3Client.class);
        when(s3.listObjectsV2(any(ListObjectsV2Request.class))).thenReturn(ListObjectsV2Response.builder()
                .commonPrefixes(CommonPrefix.builder().prefix("docs/archive/").build())
                .contents(S3Object.builder().key("docs/").eTag("\"p\"").size(0L).build(),
                        S3Object.builder().key("docs/a.txt").eTag("\"e1\"").size(4L).storageClass("STANDARD").build())
                .isTruncated(true).nextContinuationToken("tok").build());
        ListPage page = new S3StorageProvider(s3, "bucket", 2, 1000).list("docs", null);
        assertEquals(List.of("archive", "a.txt"), page.items().stream().map(FileItem::name).toList());
        assertEquals("tok", page.nextToken());
        assertEquals("e1", page.items().get(1).metadata().get("ETag"));
    }

    @Test
    void s3SearchFiltersByFileNameAndCaps() {
        S3Client s3 = mock(S3Client.class);
        when(s3.listObjectsV2(any(ListObjectsV2Request.class))).thenReturn(ListObjectsV2Response.builder().contents(
                S3Object.builder().key("x/old.zip").eTag("\"1\"").build(),
                S3Object.builder().key("x/older.zip").eTag("\"2\"").build(),
                S3Object.builder().key("old/new.txt").eTag("\"3\"").build()).build());
        List<FileItem> hits = new S3StorageProvider(s3, "b", 100, 1000).search("old", "", 1);
        assertEquals(List.of("x/old.zip"), hits.stream().map(FileItem::path).toList());
    }

    @Test
    void azureMapsBlobsAndVirtualFolders() {
        BlobItem folder = new BlobItem().setName("docs/archive/").setIsPrefix(true);
        BlobItem blob = new BlobItem().setName("docs/a.txt")
                .setProperties(new BlobItemProperties().setContentLength(3L).setAccessTier(AccessTier.HOT).setETag("\"e1\""));
        PagedResponse<BlobItem> response = new PagedResponseBase<Void, BlobItem>(null, 200, new HttpHeaders(), List.of(folder, blob), "next1", null);
        BlobContainerClient container = mock(BlobContainerClient.class);
        when(container.listBlobsByHierarchy(eq("/"), any(), any())).thenReturn(new PagedIterable<>(() -> response, t -> null));
        ListPage page = new AzureBlobStorageProvider(container, 100, 1000).list("docs", null);
        assertEquals(List.of("archive", "a.txt"), page.items().stream().map(FileItem::name).toList());
        assertEquals("next1", page.nextToken());
        assertEquals("hot", page.items().get(1).metadata().get("Storage tier").toLowerCase());
    }
}
