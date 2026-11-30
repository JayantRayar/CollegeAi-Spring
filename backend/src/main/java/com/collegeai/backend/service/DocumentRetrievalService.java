
package com.collegeai.backend.service;

import com.collegeai.backend.dto.RetrievedChunk;
import com.collegeai.backend.exception.VectorStoreException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Lazy;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.concurrent.*;

@Service
public class DocumentRetrievalService {

    private static final Logger logger =
            LoggerFactory.getLogger(DocumentRetrievalService.class);

    private static final long RETRIEVAL_TIMEOUT_MS = 8000L;
    private static final long CACHE_TTL_MS = 600_000L; // 10 minutes TTL
    private static final int MAX_CACHE_ENTRIES = 1000;

    private record CachedRetrieval(List<RetrievedChunk> chunks, long timestamp) {}
    private final ConcurrentMap<String, CachedRetrieval> retrievalCache = new ConcurrentHashMap<>();

    private final ExecutorService retrievalExecutor = Executors.newFixedThreadPool(
            Math.max(2, Runtime.getRuntime().availableProcessors()),
            runnable -> {
                Thread thread = new Thread(runnable);
                thread.setName("rag-retrieval-worker");
                thread.setDaemon(true);
                return thread;
            }
    );

    private final VectorStore vectorStore;
    private final DocumentIndexVersionService documentIndexVersionService;

    private final int topK;
    private final double similarityThreshold;
    private final boolean prewarmOnStartup;

    public DocumentRetrievalService(
            @Lazy VectorStore vectorStore,
            DocumentIndexVersionService documentIndexVersionService,
            @Value("${rag.retrieval.top-k:5}") int topK,
            @Value("${rag.retrieval.similarity-threshold:0.20}")
            double similarityThreshold,
            @Value("${app.rag.prewarm-on-startup:false}") boolean prewarmOnStartup
    ) {
        this.vectorStore = vectorStore;
        this.documentIndexVersionService = documentIndexVersionService;
        this.topK = topK;
        this.similarityThreshold = similarityThreshold;
        this.prewarmOnStartup = prewarmOnStartup;
    }

    /**
     * Optionally pre-warms the Gemini embedding model and pgvector connection
     * when explicitly enabled, isolated from startup/auth/dashboard initialization.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void preWarmEmbeddingModel() {
        if (!prewarmOnStartup) {
            logger.debug("Startup RAG pre-warming is disabled (app.rag.prewarm-on-startup=false).");
            return;
        }
        retrievalExecutor.submit(() -> {
            try {
                Thread.sleep(15000L);
                logger.info("Pre-warming Gemini embedding model and pgvector connection...");
                SearchRequest searchRequest = SearchRequest.builder()
                        .query("BMS College of Engineering Bengaluru")
                        .topK(1)
                        .similarityThreshold(0.01)
                        .build();
                vectorStore.similaritySearch(searchRequest);
                logger.info("Gemini embedding model and pgvector pre-warmed successfully.");
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
            } catch (Exception e) {
                logger.debug("Embedding pre-warming deferred or non-blocking: {}", e.getMessage());
            }
        });
    }

    /**
     * Clears the in-memory retrieval cache when documents or index versions change.
     */
    public void clearCache() {
        retrievalCache.clear();
        logger.info("Document retrieval cache invalidated.");
    }

    /**
     * Searches only chunks belonging to ACTIVE index versions with high-performance caching.
     */
    public List<RetrievedChunk> search(String query) {

        if (query == null || query.isBlank()) {
            throw new IllegalArgumentException(
                    "Search query cannot be empty."
            );
        }

        try {
            // Fetch active document index versions.
            List<Long> activeVersionIds =
                    documentIndexVersionService.getActiveVersionIds();

            if (activeVersionIds == null) {
                throw new IllegalStateException(
                        "Active document versions could not be retrieved."
                );
            }

            // No active versions is a valid empty knowledge base.
            if (activeVersionIds.isEmpty()) {
                return List.of();
            }

            // Check high-speed retrieval cache
            String normalizedKey = normalizeQueryKey(query, activeVersionIds);
            CachedRetrieval cached = retrievalCache.get(normalizedKey);
            if (cached != null && (System.currentTimeMillis() - cached.timestamp()) < CACHE_TTL_MS) {
                logger.debug("Document retrieval cache HIT for query: '{}' (chunks={})", query, cached.chunks().size());
                return cached.chunks();
            }

            // Restrict ChromaDB search to active document versions.
            String versionFilter =
                    "indexVersionId in " + activeVersionIds;

            SearchRequest searchRequest =
                    SearchRequest.builder()
                            .query(query.trim())
                            .topK(topK)
                            .similarityThreshold(similarityThreshold)
                            .filterExpression(versionFilter)
                            .build();

            Future<List<Document>> future = retrievalExecutor.submit(
                    () -> vectorStore.similaritySearch(searchRequest)
            );

            List<Document> documents;
            try {
                documents = future.get(RETRIEVAL_TIMEOUT_MS, TimeUnit.MILLISECONDS);
            } catch (TimeoutException te) {
                future.cancel(true);
                logger.warn("Vector similarity search timed out ({} ms) for query: '{}'.",
                        RETRIEVAL_TIMEOUT_MS, query);
                throw new VectorStoreException("Vector similarity search timed out after " + RETRIEVAL_TIMEOUT_MS + " ms", te);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                future.cancel(true);
                throw new VectorStoreException("Vector similarity search was interrupted", ie);
            } catch (ExecutionException ee) {
                Throwable cause = ee.getCause() != null ? ee.getCause() : ee;
                logger.warn("Vector store execution failed for query: '{}': {}", query, cause.getMessage());
                throw new VectorStoreException("Vector similarity search execution failed: " + cause.getMessage(), cause);
            }

            if (documents == null) {
                return List.of();
            }

            List<RetrievedChunk> chunks = documents.stream()
                    .map(this::convertToRetrievedChunk)
                    .toList();

            // Store in high-performance retrieval cache
            if (retrievalCache.size() > MAX_CACHE_ENTRIES) {
                cleanExpiredCache();
            }
            retrievalCache.put(normalizedKey, new CachedRetrieval(chunks, System.currentTimeMillis()));

            return chunks;

        } catch (VectorStoreException vse) {
            throw vse;
        } catch (Exception e) {
            logger.warn("Document retrieval encountered an error for query: '{}': {}", query, e.getMessage());
            throw new VectorStoreException("Document retrieval failed: " + e.getMessage(), e);
        }
    }

    private String normalizeQueryKey(String query, List<Long> versions) {
        String clean = query.trim().toLowerCase().replaceAll("\\s+", " ");
        return clean + "|v=" + versions;
    }

    private void cleanExpiredCache() {
        long now = System.currentTimeMillis();
        retrievalCache.entrySet().removeIf(entry -> (now - entry.getValue().timestamp()) > CACHE_TTL_MS);
    }

    /**
     * Converts a ChromaDB document into a RetrievedChunk.
     */
    private RetrievedChunk convertToRetrievedChunk(Document document) {

        if (document == null) {
            throw new IllegalStateException(
                    "Vector store returned a null document."
            );
        }

        Map<String, Object> metadata = document.getMetadata();

        Long documentId = requireLong(metadata, "documentId");
        String documentName = requireString(metadata, "documentName");
        Integer pageNumber = requireInteger(metadata, "pageNumber");
        Integer chunkNumber = requireInteger(metadata, "chunkNumber");

        return new RetrievedChunk(
                document.getText(),
                documentId,
                documentName,
                pageNumber,
                chunkNumber,
                document.getScore()
        );
    }

    private Long requireLong(
            Map<String, Object> metadata,
            String key
    ) {
        Object value = requireMetadataValue(metadata, key);

        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value instanceof String str) {
            try {
                return Long.parseLong(str.trim());
            } catch (NumberFormatException ignored) {}
        }

        throw invalidMetadata(key, "a numeric value");
    }

    private Integer requireInteger(
            Map<String, Object> metadata,
            String key
    ) {
        Object value = requireMetadataValue(metadata, key);

        if (value instanceof Number number) {
            long numericValue = number.longValue();

            if (numericValue < Integer.MIN_VALUE
                    || numericValue > Integer.MAX_VALUE
                    || number.doubleValue() != numericValue) {
                throw invalidMetadata(key, "a valid integer");
            }

            return (int) numericValue;
        }
        if (value instanceof String str) {
            try {
                return Integer.parseInt(str.trim());
            } catch (NumberFormatException ignored) {}
        }

        throw invalidMetadata(key, "a numeric value");
    }

    private String requireString(
            Map<String, Object> metadata,
            String key
    ) {
        Object value = requireMetadataValue(metadata, key);

        if (!(value instanceof String text) || text.isBlank()) {
            throw invalidMetadata(key, "a non-empty string");
        }

        return text;
    }

    private Object requireMetadataValue(
            Map<String, Object> metadata,
            String key
    ) {
        if (metadata == null
                || !metadata.containsKey(key)
                || metadata.get(key) == null) {
            throw invalidMetadata(key, "a present value");
        }

        return metadata.get(key);
    }

    private IllegalStateException invalidMetadata(
            String key,
            String expected
    ) {
        return new IllegalStateException(
                "Invalid ChromaDB document metadata: '"
                        + key + "' must be " + expected + "."
        );
    }
}
