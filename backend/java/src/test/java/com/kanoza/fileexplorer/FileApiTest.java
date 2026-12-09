package com.kanoza.fileexplorer;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class FileApiTest {
    static Path root;

    @BeforeAll
    static void createFiles() throws IOException {
        root = Files.createTempDirectory("kfe");
        Files.createDirectories(root.resolve("docs/archive"));
        Files.write(root.resolve("docs/report.pdf"), new byte[100]);
        Files.write(root.resolve("docs/archive/old.zip"), new byte[] {1});
        Files.writeString(root.resolve("readme.md"), "hi");
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) throws IOException {
        createFiles();
        r.add("storage.local-root", () -> root.toString());
        r.add("storage.page-size", () -> "2");
    }

    @Autowired MockMvc mvc;

    @Test
    void listsFoldersFirstWithContractShape() throws Exception {
        mvc.perform(get("/api/files"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[0].name", is("docs")))
                .andExpect(jsonPath("$.items[0].isFolder", is(true)))
                .andExpect(jsonPath("$.items[0].size").doesNotExist())
                .andExpect(jsonPath("$.items[1].size", is(2)))
                .andExpect(jsonPath("$.items[1].contentType", is("text/markdown")))
                .andExpect(jsonPath("$.nextToken").doesNotExist());
    }

    @Test
    void searchIsRecursiveAndCaseInsensitive() throws Exception {
        mvc.perform(get("/api/files/search").param("q", "OLD"))
                .andExpect(jsonPath("$.items[0].path", is("docs/archive/old.zip")));
    }

    @Test
    void metadataAndNotFound() throws Exception {
        mvc.perform(get("/api/files/metadata").param("path", "docs/report.pdf"))
                .andExpect(jsonPath("$.contentType", is("application/pdf")));
        mvc.perform(get("/api/files/metadata").param("path", "nope.txt")).andExpect(status().isNotFound());
        mvc.perform(get("/api/files").param("path", "docs/report.pdf")).andExpect(status().isNotFound());
    }

    @Test
    void pathTraversalIsRejected() throws Exception {
        for (String bad : new String[] {"../", "docs/../../etc", "..", "a\\..\\b"}) {
            mvc.perform(get("/api/files").param("path", bad)).andExpect(status().isBadRequest());
            mvc.perform(get("/api/files/metadata").param("path", bad)).andExpect(status().isBadRequest());
        }
    }

    @Test
    void apiIsReadOnly() throws Exception {
        mvc.perform(post("/api/files")).andExpect(status().isMethodNotAllowed());
        mvc.perform(put("/api/files")).andExpect(status().isMethodNotAllowed());
        mvc.perform(delete("/api/files")).andExpect(status().isMethodNotAllowed());
    }
}
