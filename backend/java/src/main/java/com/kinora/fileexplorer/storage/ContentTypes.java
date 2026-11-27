package com.kinora.fileexplorer.storage;

import java.util.Locale;
import java.util.Map;
import org.springframework.http.MediaTypeFactory;

final class ContentTypes {
    /** Types Spring's built-in table does not know. */
    private static final Map<String, String> EXTRA = Map.of("md", "text/markdown", "yml", "application/yaml", "yaml", "application/yaml");

    private ContentTypes() {}

    static String guess(String fileName) {
        int dot = fileName.lastIndexOf('.');
        String ext = dot < 0 ? "" : fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
        String extra = EXTRA.get(ext);
        return extra != null ? extra : MediaTypeFactory.getMediaType(fileName).map(Object::toString).orElse(null);
    }
}
