package com.collegeai.backend.dto;

import java.util.List;

public record AdminAnalyticsResponse(
        long totalUsers,
        long totalStudents,
        long totalAdmins,
        long totalConversations,
        long totalMessages,
        long totalDocuments,
        long processedDocuments,
        long totalCampusLocations,
        List<FrequentQueryDto> recentOrFrequentQueries
) {
    public record FrequentQueryDto(String query, String time) {}
}
