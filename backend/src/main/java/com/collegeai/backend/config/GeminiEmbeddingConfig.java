package com.collegeai.backend.config;

import io.micrometer.observation.ObservationRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.google.genai.embedding.GoogleGenAiEmbeddingConnectionDetails;
import org.springframework.ai.google.genai.text.GoogleGenAiTextEmbeddingModel;
import org.springframework.ai.google.genai.text.GoogleGenAiTextEmbeddingOptions;
import org.springframework.ai.retry.RetryUtils;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.core.retry.RetryTemplate;
import org.springframework.util.StringUtils;

/**
 * Configuration for Google Gemini Embeddings using the Gemini Developer API.
 * Ensures that embeddings are generated using the existing GEMINI_API_KEY without
 * requiring Google Cloud Vertex AI, project-id, location, billing, or service account credentials.
 * Preserves gemini-embedding-001 with 768 dimensions for Neon pgvector compatibility.
 */
@Configuration
public class GeminiEmbeddingConfig {

    private static final Logger log = LoggerFactory.getLogger(GeminiEmbeddingConfig.class);

    @Value("${spring.ai.google.genai.embedding.api-key:${spring.ai.google.genai.api-key:${GEMINI_API_KEY:dummy_gemini_key}}}")
    private String geminiApiKey;

    @Value("${spring.ai.google.genai.embedding.text.model:gemini-embedding-001}")
    private String embeddingModelName;

    @Value("${spring.ai.google.genai.embedding.text.dimensions:768}")
    private int embeddingDimensions;

    /**
     * Builds connection details explicitly in Gemini Developer API mode with the provided API key.
     * Prevents Spring AI from defaulting to Google Cloud Vertex AI mode and demanding project-id.
     */
    @Bean
    @ConditionalOnMissingBean
    public GoogleGenAiEmbeddingConnectionDetails googleGenAiEmbeddingConnectionDetails() {
        String key = StringUtils.hasText(geminiApiKey) ? geminiApiKey.trim() : "dummy_gemini_key";
        boolean hasValidKey = !"dummy_gemini_key".equals(key) && !key.isBlank();
        log.info("Configuring GoogleGenAiEmbeddingConnectionDetails in Gemini Developer API mode (API key configured: {})", hasValidKey);

        return GoogleGenAiEmbeddingConnectionDetails.builder()
                .apiKey(key)
                .build();
    }

    /**
     * Primary EmbeddingModel bean backed by gemini-embedding-001 with 768 dimensions.
     */
    @Bean
    @Primary
    @ConditionalOnMissingBean(EmbeddingModel.class)
    public GoogleGenAiTextEmbeddingModel googleGenAiTextEmbedding(
            GoogleGenAiEmbeddingConnectionDetails connectionDetails,
            ObjectProvider<RetryTemplate> retryTemplate,
            ObjectProvider<ObservationRegistry> observationRegistry) {

        log.info("Initializing primary GoogleGenAiTextEmbeddingModel in Developer API mode with model='{}', dimensions={}",
                embeddingModelName, embeddingDimensions);

        GoogleGenAiTextEmbeddingOptions options = GoogleGenAiTextEmbeddingOptions.builder()
                .model(embeddingModelName)
                .dimensions(embeddingDimensions)
                .build();

        RetryTemplate retry = null;
        if (retryTemplate != null) {
            try {
                retry = retryTemplate.getIfAvailable();
            } catch (Exception ignored) {}
        }
        if (retry == null) {
            retry = RetryUtils.DEFAULT_RETRY_TEMPLATE;
        }

        ObservationRegistry observation = null;
        if (observationRegistry != null) {
            try {
                observation = observationRegistry.getIfAvailable();
            } catch (Exception ignored) {}
        }
        if (observation == null) {
            observation = ObservationRegistry.NOOP;
        }

        return new GoogleGenAiTextEmbeddingModel(
                connectionDetails,
                options,
                retry,
                observation
        );
    }
}
