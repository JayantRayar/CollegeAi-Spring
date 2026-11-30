package com.collegeai.backend.service;

import com.collegeai.backend.dto.DocumentResponse;
import com.collegeai.backend.entity.Document;
import com.collegeai.backend.exception.DocumentUploadException;
import com.collegeai.backend.repository.DocumentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/**
 * Handles document-related business operations.
 */
@Service
@RequiredArgsConstructor
public class DocumentService {

    private static final long MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
    private static final byte[] PDF_MAGIC_BYTES = new byte[]{0x25, 0x50, 0x44, 0x46, 0x2D}; // %PDF-

    private final DocumentRepository documentRepository;
    private final CloudinaryService cloudinaryService;

    /**
     * Returns all uploaded documents.
     *
     * Converts database entities into
     * frontend-safe response DTOs.
     */
    @Transactional(readOnly = true)
    public List<DocumentResponse> getAllDocuments() {

        return documentRepository.findAll()
                .stream()
                .map(DocumentResponse::from)
                .toList();
    }

    /**
     * Uploads a PDF to Cloudinary and stores
     * its metadata in PostgreSQL.
     */
    public DocumentResponse uploadDocument(
            MultipartFile file) {

        // Validate the file before uploading it.
        String sanitizedFilename = validatePdf(file);

        // Upload the PDF to Cloudinary.
        Map uploadResult =
                cloudinaryService.uploadFile(file);

        // Create document metadata.
        Document document =
                new Document();

        document.setOriginalFilename(
                sanitizedFilename
        );

        document.setPublicId(
                (String) uploadResult.get("public_id")
        );

        document.setSecureUrl(
                (String) uploadResult.get("secure_url")
        );

        document.setResourceType(
                (String) uploadResult.get("resource_type")
        );

        document.setFileSize(
                file.getSize()
        );

        /*
         * Save document metadata in PostgreSQL.
         *
         * Cloudinary and PostgreSQL are separate systems.
         * If PostgreSQL fails after Cloudinary succeeds,
         * delete the Cloudinary file to prevent an orphaned file.
         */
        try {

            Document savedDocument =
                    documentRepository.save(document);

            // Return frontend-safe DTO.
            return DocumentResponse.from(
                    savedDocument
            );

        } catch (Exception e) {

            // PostgreSQL save failed after Cloudinary upload.
            // Clean up the Cloudinary file.
            cloudinaryService.deleteFile(
                    document.getPublicId()
            );

            // Re-throw the original database error.
            throw e;
        }
    }

    /**
     * Validates an uploaded PDF before
     * sending it to Cloudinary.
     *
     * Checks:
     * 1. File presence and size bounds.
     * 2. Filename validity and extension (.pdf).
     * 3. MIME type conformance.
     * 4. Magic byte signature (%PDF-).
     *
     * @return sanitized base filename without path traversal sequences
     */
    private String validatePdf(
            MultipartFile file) {

        // Check whether a file was actually provided.
        if (file == null || file.isEmpty()) {

            throw new DocumentUploadException(
                    "PDF file is required."
            );
        }

        if (file.getSize() > MAX_UPLOAD_SIZE_BYTES) {
            throw new DocumentUploadException(
                    "PDF file exceeds the maximum allowable size of " +
                    (MAX_UPLOAD_SIZE_BYTES / (1024 * 1024)) + " MB."
            );
        }

        // Get the original filename.
        String rawFilename = file.getOriginalFilename();

        // Make sure the filename exists.
        if (rawFilename == null || rawFilename.isBlank()) {

            throw new DocumentUploadException(
                    "PDF filename is required."
            );
        }

        // Sanitize filename to prevent directory traversal
        String baseFilename = java.nio.file.Paths.get(rawFilename).getFileName().toString();
        if (baseFilename.isBlank()) {
            throw new DocumentUploadException("Invalid PDF filename.");
        }

        // Check the file extension.
        if (!baseFilename.toLowerCase().endsWith(".pdf")) {

            throw new DocumentUploadException(
                    "Only PDF files are allowed."
            );
        }

        // Check Content-Type if available
        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()) {
            String lowerType = contentType.toLowerCase().split(";")[0].trim();
            if (!lowerType.equals("application/pdf") &&
                !lowerType.equals("application/x-pdf") &&
                !lowerType.equals("application/octet-stream")) {
                throw new DocumentUploadException("Invalid content type for PDF: " + lowerType);
            }
        }

        // Validate PDF magic bytes (%PDF-)
        byte[] magic = new byte[PDF_MAGIC_BYTES.length];
        try (java.io.InputStream is = file.getInputStream()) {
            int read = is.read(magic);
            if (read < PDF_MAGIC_BYTES.length || !java.util.Arrays.equals(magic, PDF_MAGIC_BYTES)) {
                throw new DocumentUploadException("Uploaded file does not have a valid PDF header signature (%PDF-).");
            }
        } catch (java.io.IOException e) {
            throw new DocumentUploadException("Failed to read uploaded file signature: " + e.getMessage());
        }

        return baseFilename.replaceAll("[^a-zA-Z0-9._-]", "_");
    }
}