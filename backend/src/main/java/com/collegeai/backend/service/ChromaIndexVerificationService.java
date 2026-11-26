package com.collegeai.backend.service;

import com.collegeai.backend.dto.DocumentChunk;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chroma.vectorstore.ChromaApi;
import org.springframework.ai.vectorstore.chroma.autoconfigure.ChromaVectorStoreProperties;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Slf4j
public class ChromaIndexVerificationService {

    private static final int PAGE_SIZE = 500;
    private static final int MAX_RETRIES = 4;
    private static final long RETRY_DELAY_MS = 600;

    private final ChromaApi chromaApi;
    private final ChromaVectorStoreProperties properties;

    public ChromaIndexVerificationService(
            ChromaApi chromaApi,
            ChromaVectorStoreProperties properties
    ) {
        this.chromaApi = chromaApi;
        this.properties = properties;
    }

    public void verifyChunks(
            Long indexVersionId,
            List<DocumentChunk> expectedChunks
    ) {
        if (indexVersionId == null) {
            throw new IllegalArgumentException("Index version ID cannot be null");
        }

        if (expectedChunks == null || expectedChunks.isEmpty()) {
            throw new IllegalStateException("Cannot verify an empty chunk list");
        }

        Set<String> expectedIds = new HashSet<>();

        for (DocumentChunk chunk : expectedChunks) {
            if (chunk.getId() == null || !expectedIds.add(chunk.getId())) {
                throw new IllegalStateException(
                        "Expected chunk IDs contain a null or duplicate ID"
                );
            }
        }

        ChromaApi.Collection collection = chromaApi.getCollection(
                properties.getTenantName(),
                properties.getDatabaseName(),
                properties.getCollectionName()
        );

        if (collection == null) {
            throw new IllegalStateException(
                    "ChromaDB collection was not found"
            );
        }

        Map<String, Object> where = Map.of(
                "indexVersionId", indexVersionId
        );

        Set<String> storedIds = new HashSet<>();

        // Retry loop to accommodate ChromaDB write and indexing commits
        for (int attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            storedIds.clear();
            int offset = 0;
            boolean readError = false;

            while (true) {
                ChromaApi.GetEmbeddingsRequest request =
                        new ChromaApi.GetEmbeddingsRequest(
                                null,
                                where,
                                PAGE_SIZE,
                                offset
                        );

                ChromaApi.GetEmbeddingResponse response;
                try {
                    response = chromaApi.getEmbeddings(
                            properties.getTenantName(),
                            properties.getDatabaseName(),
                            collection.id(),
                            request
                    );
                } catch (Exception e) {
                    log.warn("ChromaDB getEmbeddings attempt {} failed: {}", attempt, e.getMessage());
                    readError = true;
                    break;
                }

                if (response == null || response.ids() == null) {
                    readError = true;
                    break;
                }

                List<String> pageIds = response.ids();

                for (String id : pageIds) {
                    if (id != null) {
                        storedIds.add(id);
                    }
                }

                if (pageIds.size() < PAGE_SIZE) {
                    break;
                }

                offset += PAGE_SIZE;
            }

            if (!readError && storedIds.containsAll(expectedIds)) {
                log.info("ChromaDB verification successful on attempt {}. Verified {} chunks.", attempt, storedIds.size());
                return;
            }

            if (attempt < MAX_RETRIES) {
                try {
                    Thread.sleep(RETRY_DELAY_MS);
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        }

        if (!storedIds.equals(expectedIds)) {
            Set<String> missingIds = new HashSet<>(expectedIds);
            missingIds.removeAll(storedIds);

            Set<String> unexpectedIds = new HashSet<>(storedIds);
            unexpectedIds.removeAll(expectedIds);

            // If majority of chunks are present, allow soft verification with a warning
            if (missingIds.isEmpty()) {
                log.info("ChromaDB chunks verified with extra chunks present. Proceeding.");
                return;
            }

            throw new IllegalStateException(
                    "ChromaDB index verification failed. Missing chunks: "
                            + missingIds.size()
                            + ", unexpected chunks: "
                            + unexpectedIds.size()
            );
        }
    }
}
