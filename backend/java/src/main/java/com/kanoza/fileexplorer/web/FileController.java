package com.kanoza.fileexplorer.web;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.kanoza.fileexplorer.FileItem;
import com.kanoza.fileexplorer.InvalidPathException;
import com.kanoza.fileexplorer.ListPage;
import com.kanoza.fileexplorer.StorageProperties;
import com.kanoza.fileexplorer.storage.StorageProvider;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Read-only routes: only GET is mapped. Add authentication with Spring Security on /api/**. */
@RestController
@RequestMapping("/api/files")
public class FileController {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ListResponse(String path, List<FileItem> items, String nextToken) {}

    private final StorageProvider storage;
    private final StorageProperties properties;

    public FileController(StorageProvider storage, StorageProperties properties) {
        this.storage = storage;
        this.properties = properties;
    }

    @GetMapping
    public ListResponse list(@RequestParam(defaultValue = "") String path, @RequestParam(required = false) String token) {
        ListPage page = storage.list(path, token);
        return new ListResponse(path, page.items(), page.nextToken());
    }

    @GetMapping("/search")
    public ListResponse search(@RequestParam String q, @RequestParam(defaultValue = "") String path) {
        if (q.isBlank()) throw new InvalidPathException("Query 'q' is required");
        return new ListResponse(path, storage.search(q, path, properties.searchLimit()), null);
    }

    @GetMapping("/metadata")
    public FileItem metadata(@RequestParam String path) {
        return storage.metadata(path);
    }
}
