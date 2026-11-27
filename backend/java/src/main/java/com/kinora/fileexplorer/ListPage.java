package com.kinora.fileexplorer;

import java.util.List;

/** One page of a folder listing. {@code nextToken} is null on the last page. */
public record ListPage(List<FileItem> items, String nextToken) {}
