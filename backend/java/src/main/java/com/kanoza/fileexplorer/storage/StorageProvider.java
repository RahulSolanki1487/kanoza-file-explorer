package com.kanoza.fileexplorer.storage;

import com.kanoza.fileexplorer.FileItem;
import com.kanoza.fileexplorer.ListPage;
import java.util.List;

/** Read-only storage abstraction. There are deliberately no write methods. */
public interface StorageProvider {
    ListPage list(String path, String token);

    List<FileItem> search(String query, String path, int limit);

    FileItem metadata(String path);
}
