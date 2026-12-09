package com.kanoza.fileexplorer.web;

import com.kanoza.fileexplorer.StorageProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CorsConfig implements WebMvcConfigurer {
    private final StorageProperties properties;

    public CorsConfig(StorageProperties properties) {
        this.properties = properties;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**").allowedOrigins(properties.corsOrigins().toArray(String[]::new)).allowedMethods("GET");
    }
}
