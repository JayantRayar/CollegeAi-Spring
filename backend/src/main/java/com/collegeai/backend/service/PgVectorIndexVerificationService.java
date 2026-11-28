package com.collegeai.backend.service;

import com.collegeai.backend.dto.DocumentChunk;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Verifies that document chunks for a specific index version
 * are correctly stored in the PostgreSQL pgvector vector_store table.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class PgVectorIndexVerificationService {

    private static final int MAX_RETRIES = 3;
    private static final long RETRY_DELAY_MS = 250;

    private final JdbcTemplate jdbcTemplate;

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
            if (chunk.getId() == null || !expectedIds.add(chunk.getId().toLowerCase())) {
                throw new IllegalStateException(
                        "Expected chunk IDs contain a null or duplicate ID"
                );
            }
        }

        Set<String> storedIds = new HashSet<>();
        String sql = "SELECT id::text FROM vector_store WHERE metadata->>'indexVersionId' = ?";

        for (int attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            storedIds.clear();
            try {
                List<String> idList = jdbcTemplate.query(
                        sql,
                        (rs, rowNum) -> rs.getString(1).toLowerCase(),
                        String.valueOf(indexVersionId)
                );
                storedIds.addAll(idList);
            } catch (Exception e) {
                log.warn("pgvector index verification query attempt {} failed: {}", attempt, e.getMessage());
            }

            if (storedIds.containsAll(expectedIds)) {
                log.info("pgvector verification successful on attempt {}. Verified {} chunks for version {}.",
                        attempt, storedIds.size(), indexVersionId);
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

        Set<String> missingIds = new HashSet<>(expectedIds);
        missingIds.removeAll(storedIds);

        if (missingIds.isEmpty()) {
            log.info("pgvector chunks verified with extra chunks present. Proceeding.");
            return;
        }

        throw new IllegalStateException(
                "pgvector index verification failed for indexVersionId " + indexVersionId
                        + ". Expected: " + expectedIds.size()
                        + ", Found: " + storedIds.size()
                        + ", Missing: " + missingIds.size()
        );
    }
}
