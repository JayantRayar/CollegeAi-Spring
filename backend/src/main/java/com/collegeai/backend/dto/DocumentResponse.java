package com.collegeai.backend.dto;

import com.collegeai.backend.entity.Document;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

/**
 * Public API response for a document.
 * Provides all field aliases for complete frontend compatibility.
 */
@Getter
@AllArgsConstructor
public class DocumentResponse {

    private Long documentId;
    private String documentName;
    private String status;
    private Long fileSize;
    private LocalDateTime uploadedAt;

    public Long getId() {
        return documentId;
    }

    public String getOriginalFilename() {
        return documentName;
    }

    public String getName() {
        return documentName;
    }

    public LocalDateTime getCreatedAt() {
        return uploadedAt;
    }

    public static DocumentResponse from(Document document) {
        return new DocumentResponse(
                document.getId(),
                document.getOriginalFilename(),
                document.getStatus().name(),
                document.getFileSize(),
                document.getUploadedAt()
        );
    }
}
