package com.kanoza.fileexplorer;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Instant;
import java.util.Map;

/** One file or folder. Mirrors the TypeScript FileItem; null members are omitted from the JSON. */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record FileItem(
        String name,
        String path,
        @JsonProperty("isFolder") boolean isFolder,
        Long size,
        Instant modified,
        Instant created,
        String contentType,
        Map<String, String> metadata) {

    public static FileItem folder(String name, String path) {
        return new FileItem(name, path, true, null, null, null, null, null);
    }
}
