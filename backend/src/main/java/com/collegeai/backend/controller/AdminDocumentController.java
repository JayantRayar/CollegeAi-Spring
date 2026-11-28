package com.collegeai.backend.controller;

import com.collegeai.backend.dto.DocumentDeleteResponse;
import com.collegeai.backend.dto.DocumentProcessingJobResponse;
import com.collegeai.backend.dto.DocumentReindexResult;
import com.collegeai.backend.entity.DocumentProcessingJob;
import com.collegeai.backend.service.DocumentProcessingJobService;
import com.collegeai.backend.service.DocumentProcessingScheduler;
import com.collegeai.backend.service.DocumentProcessingService;
import com.collegeai.backend.service.DocumentReindexingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.concurrent.CompletableFuture;

@RestController
@RequestMapping("/api/admin/documents")
@RequiredArgsConstructor
public class AdminDocumentController {

    private final DocumentProcessingJobService jobService;
    private final DocumentProcessingService documentProcessingService;
    private final DocumentProcessingScheduler documentProcessingScheduler;
    private final DocumentReindexingService documentReindexingService;

    // Reindex all existing documents from Cloudinary into pgvector without deleting existing records
    @PostMapping("/reindex")
    public ResponseEntity<DocumentReindexResult> reindexAllDocuments() {
        DocumentReindexResult result = documentReindexingService.reindexAllDocuments();
        return ResponseEntity.ok(result);
    }

    // Enqueue a document for background processing and immediately trigger the worker.
    @PostMapping("/{id}/process")
    public ResponseEntity<DocumentProcessingJobResponse> processDocument(
            @PathVariable Long id) {

        DocumentProcessingJob job = jobService.createJob(id);

        DocumentProcessingJobResponse response =
                DocumentProcessingJobResponse.from(job);

        // Instantly trigger worker in background
        CompletableFuture.runAsync(documentProcessingScheduler::processNextJob);

        return ResponseEntity.accepted().body(response);
    }

    // Permanently delete a document.
    @DeleteMapping("/{id}")
    public ResponseEntity<DocumentDeleteResponse> deleteDocument(
            @PathVariable Long id) {

        documentProcessingService.deleteDocument(id);

        DocumentDeleteResponse response =
                new DocumentDeleteResponse(
                        "Document permanently deleted successfully.",
                        id
                );

        return ResponseEntity.ok(response);
    }
}
