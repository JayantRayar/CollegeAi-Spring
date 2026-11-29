package com.collegeai.backend.rag;

import com.collegeai.backend.config.GeminiEmbeddingConfig;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.ai.google.genai.embedding.GoogleGenAiEmbeddingConnectionDetails;
import org.springframework.ai.google.genai.text.GoogleGenAiTextEmbeddingModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class GeminiEmbeddingConfigTest {

    @Test
    @DisplayName("GeminiEmbeddingConfig initializes GoogleGenAiEmbeddingConnectionDetails with apiKey in Developer API mode")
    void testConnectionDetailsDeveloperApiMode() {
        GeminiEmbeddingConfig config = new GeminiEmbeddingConfig();
        ReflectionTestUtils.setField(config, "geminiApiKey", "test-gemini-key-12345");
        ReflectionTestUtils.setField(config, "embeddingModelName", "gemini-embedding-001");
        ReflectionTestUtils.setField(config, "embeddingDimensions", 768);

        GoogleGenAiEmbeddingConnectionDetails details = config.googleGenAiEmbeddingConnectionDetails();

        assertNotNull(details, "Connection details must not be null");
        assertEquals("test-gemini-key-12345", details.getApiKey(), "API key must match configured key");
        assertNull(details.getProjectId(), "Project ID must be null for Developer API mode (no Vertex AI)");
        assertNotNull(details.getGenAiClient(), "GenAI client must be initialized");
    }

    @Test
    @DisplayName("GeminiEmbeddingConfig falls back to dummy key during test/local without throwing project-id error")
    void testConnectionDetailsDummyKeyFallback() {
        GeminiEmbeddingConfig config = new GeminiEmbeddingConfig();
        ReflectionTestUtils.setField(config, "geminiApiKey", "");
        ReflectionTestUtils.setField(config, "embeddingModelName", "gemini-embedding-001");
        ReflectionTestUtils.setField(config, "embeddingDimensions", 768);

        GoogleGenAiEmbeddingConnectionDetails details = config.googleGenAiEmbeddingConnectionDetails();

        assertNotNull(details);
        assertEquals("dummy_gemini_key", details.getApiKey());
        assertNull(details.getProjectId(), "Project ID must remain null; must not require Vertex AI project-id");
    }

    @Test
    @DisplayName("GeminiEmbeddingConfig initializes GoogleGenAiTextEmbeddingModel with gemini-embedding-001 and 768 dimensions")
    @SuppressWarnings("unchecked")
    void testTextEmbeddingModelCreation() {
        GeminiEmbeddingConfig config = new GeminiEmbeddingConfig();
        ReflectionTestUtils.setField(config, "geminiApiKey", "test-key");
        ReflectionTestUtils.setField(config, "embeddingModelName", "gemini-embedding-001");
        ReflectionTestUtils.setField(config, "embeddingDimensions", 768);

        GoogleGenAiEmbeddingConnectionDetails details = config.googleGenAiEmbeddingConnectionDetails();
        ObjectProvider retryTemplateProvider = mock(ObjectProvider.class);
        ObjectProvider observationRegistryProvider = mock(ObjectProvider.class);

        GoogleGenAiTextEmbeddingModel model = config.googleGenAiTextEmbedding(
                details,
                retryTemplateProvider,
                observationRegistryProvider
        );

        assertNotNull(model, "EmbeddingModel must not be null");
        assertNotNull(model.options, "Embedding options must be present");
        assertEquals("gemini-embedding-001", model.options.getModel(), "Model must be gemini-embedding-001");
        assertEquals(768, model.options.getDimensions(), "Dimensions must be 768 for pgvector compatibility");
    }
}
