package com.kanoza.fileexplorer;

/** The requested file or folder does not exist (HTTP 404). */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String path) { super("Not found: " + path); }
}
