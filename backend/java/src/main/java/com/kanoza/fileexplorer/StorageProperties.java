package com.kanoza.fileexplorer;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Bound from "storage.*" in application.yml or STORAGE_* environment variables. */
@ConfigurationProperties(prefix = "storage")
public record StorageProperties(
        String provider,            // local | azure | s3
        String localRoot,
        String azureConnectionString,
        String azureContainer,
        String s3Bucket,
        String s3Region,
        String s3EndpointUrl,       // e.g. MinIO
        Integer pageSize,
        Integer searchLimit,
        List<String> corsOrigins) {

    public StorageProperties {
        if (provider == null) provider = "local";
        if (localRoot == null) localRoot = "../sample-files";
        if (pageSize == null) pageSize = 100;
        if (searchLimit == null) searchLimit = 200;
        if (corsOrigins == null) corsOrigins = List.of("http://localhost:5173", "http://localhost:4200");
    }
}
