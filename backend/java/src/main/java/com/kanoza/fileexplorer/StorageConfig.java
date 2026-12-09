package com.kanoza.fileexplorer;

import com.azure.storage.blob.BlobContainerClient;
import com.azure.storage.blob.BlobContainerClientBuilder;
import com.kanoza.fileexplorer.storage.AzureBlobStorageProvider;
import com.kanoza.fileexplorer.storage.LocalStorageProvider;
import com.kanoza.fileexplorer.storage.S3StorageProvider;
import com.kanoza.fileexplorer.storage.StorageProvider;
import java.net.URI;
import java.nio.file.Path;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;

/** One bean per storage service, chosen by storage.provider. Add a new service by adding a bean here. */
@Configuration
public class StorageConfig {
    private static final int SCAN_LIMIT = 50_000;

    @Bean
    @ConditionalOnProperty(name = "storage.provider", havingValue = "local", matchIfMissing = true)
    StorageProvider localStorage(StorageProperties p) {
        return new LocalStorageProvider(Path.of(p.localRoot()), p.pageSize(), SCAN_LIMIT);
    }

    @Bean
    @ConditionalOnProperty(name = "storage.provider", havingValue = "azure")
    StorageProvider azureStorage(StorageProperties p) {
        BlobContainerClient container = new BlobContainerClientBuilder()
                .connectionString(p.azureConnectionString()).containerName(p.azureContainer()).buildClient();
        return new AzureBlobStorageProvider(container, p.pageSize(), SCAN_LIMIT);
    }

    @Bean
    @ConditionalOnProperty(name = "storage.provider", havingValue = "s3")
    StorageProvider s3Storage(StorageProperties p) {
        S3ClientBuilder builder = S3Client.builder();
        if (p.s3Region() != null) builder.region(Region.of(p.s3Region()));
        if (p.s3EndpointUrl() != null) builder.endpointOverride(URI.create(p.s3EndpointUrl())).forcePathStyle(true);
        return new S3StorageProvider(builder.build(), p.s3Bucket(), p.pageSize(), SCAN_LIMIT);
    }
}
