package com.collegeai.backend.service;

import com.collegeai.backend.dto.DocumentChunk;
import com.collegeai.backend.dto.DocumentReindexResult;
import com.collegeai.backend.entity.Document;
import com.collegeai.backend.repository.DocumentRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.concurrent.CompletableFuture;

/**
 * Service to reindex existing knowledge-base documents from Cloudinary
 * into PostgreSQL pgvector using Gemini embeddings without deleting
 * existing document records or database metadata.
 */
@Service
@Slf4j
public class DocumentReindexingService {

    private final DocumentRepository documentRepository;
    private final ObjectProvider<DocumentProcessingService> documentProcessingServiceProvider;
    private final boolean reindexOnStartup;

    public DocumentReindexingService(
            DocumentRepository documentRepository,
            ObjectProvider<DocumentProcessingService> documentProcessingServiceProvider,
            @Value("${app.rag.reindex-on-startup:false}") boolean reindexOnStartup
    ) {
        this.documentRepository = documentRepository;
        this.documentProcessingServiceProvider = documentProcessingServiceProvider;
        this.reindexOnStartup = reindexOnStartup;
    }

    /**
     * Reindexes all documents present in the PostgreSQL database by downloading
     * their PDFs from Cloudinary, chunking, generating Gemini embeddings, and
     * activating the new pgvector index version. Existing database records are preserved.
     */
    public DocumentReindexResult reindexAllDocuments() {
        DocumentProcessingService documentProcessingService = documentProcessingServiceProvider.getObject();
        List<Document> documents = documentRepository.findAll();
        log.info("Starting knowledge-base reindexing for {} document(s) from Cloudinary into pgvector", documents.size());

        DocumentReindexResult result = new DocumentReindexResult();
        result.setTotalDocuments(documents.size());

        int success = 0;
        int failed = 0;

        for (int i = 0; i < documents.size(); i++) {
            Document doc = documents.get(i);
            int currentNumber = i + 1;
            log.info("[{}/{}] Reindexing document ID={}, filename='{}'",
                    currentNumber, documents.size(), doc.getId(), doc.getOriginalFilename());

            if (doc.getSecureUrl() == null || doc.getSecureUrl().isBlank()) {
                log.warn("Document ID={} has no Cloudinary secure URL, skipping.", doc.getId());
                failed++;
                result.getDetails().add(new DocumentReindexResult.DocumentReindexItem(
                        doc.getId(),
                        doc.getOriginalFilename(),
                        "SKIPPED",
                        "Missing Cloudinary secure URL"
                ));
                continue;
            }

            try {
                List<DocumentChunk> chunks = documentProcessingService.processDocument(doc.getId());
                success++;
                log.info("Successfully reindexed document ID={} with {} chunks.", doc.getId(), chunks.size());
                result.getDetails().add(new DocumentReindexResult.DocumentReindexItem(
                        doc.getId(),
                        doc.getOriginalFilename(),
                        "SUCCESS",
                        "Reindexed " + chunks.size() + " chunks"
                ));
            } catch (Exception e) {
                failed++;
                log.error("Failed to reindex document ID={}: {}", doc.getId(), e.getMessage(), e);
                result.getDetails().add(new DocumentReindexResult.DocumentReindexItem(
                        doc.getId(),
                        doc.getOriginalFilename(),
                        "FAILED",
                        e.getMessage()
                ));
            }
        }

        result.setSuccessCount(success);
        result.setFailedCount(failed);
        log.info("Reindexing completed: total={}, success={}, failed={}",
                documents.size(), success, failed);

        return result;
    }

    /**
     * Optional startup hook: if app.rag.reindex-on-startup=true, runs reindexing
     * in the background after the application is ready.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        if (!reindexOnStartup) {
            log.info("Startup reindexing is disabled (app.rag.reindex-on-startup=false).");
            return;
        }

        log.info("app.rag.reindex-on-startup is true. Triggering knowledge-base reindexing in background...");
        CompletableFuture.runAsync(() -> {
            try {
                DocumentReindexResult result = reindexAllDocuments();
                log.info("Startup reindexing finished: {}/{} succeeded.",
                        result.getSuccessCount(), result.getTotalDocuments());
            } catch (Exception e) {
                log.error("Error during startup reindexing: {}", e.getMessage(), e);
            }
        });
    }
}
