package com.kinora.fileexplorer;

/** The requested path is malformed or escapes the storage root (HTTP 400). */
public class InvalidPathException extends RuntimeException {
    public InvalidPathException(String message) { super(message); }
}
