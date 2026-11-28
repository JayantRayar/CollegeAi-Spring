package com.collegeai.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DocumentReindexResult {

    private int totalDocuments;
    private int successCount;
    private int failedCount;
    private List<DocumentReindexItem> details = new ArrayList<>();

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DocumentReindexItem {
        private Long documentId;
        private String filename;
        private String status;
        private String message;
    }
}
