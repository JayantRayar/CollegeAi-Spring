package com.collegeai.backend.rag;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.ai.google.genai.text.GoogleGenAiTextEmbeddingModelName;
import org.springframework.ai.google.genai.text.GoogleGenAiTextEmbeddingOptions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class EmbeddingModelCompatibilityTest {

    @Test
    @DisplayName("Verify Spring AI supports gemini-embedding-001 model")
    void testGeminiEmbeddingModelSupport() {
        GoogleGenAiTextEmbeddingModelName model = GoogleGenAiTextEmbeddingModelName.GEMINI_EMBEDDING_001;
        assertNotNull(model);
        assertEquals("gemini-embedding-001", model.getName());
    }

    @Test
    @DisplayName("Verify embedding options configure 768 dimensions for pgvector compatibility")
    void testEmbeddingOptionsWithCustomDimensions() {
        GoogleGenAiTextEmbeddingOptions options = GoogleGenAiTextEmbeddingOptions.builder()
                .model("gemini-embedding-001")
                .dimensions(768)
                .build();

        assertNotNull(options);
        assertEquals("gemini-embedding-001", options.getModel());
        assertEquals(768, options.getDimensions());
    }
}
