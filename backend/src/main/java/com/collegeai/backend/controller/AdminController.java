package com.collegeai.backend.controller;

import com.collegeai.backend.dto.AdminAnalyticsResponse;
import com.collegeai.backend.dto.UpdateUserRoleRequest;
import com.collegeai.backend.dto.UserResponse;
import com.collegeai.backend.entity.ChatMessage;
import com.collegeai.backend.entity.DocumentStatus;
import com.collegeai.backend.entity.Role;
import com.collegeai.backend.entity.User;
import com.collegeai.backend.exception.ResourceNotFoundException;
import com.collegeai.backend.repository.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final UserRepository userRepository;
    private final ChatConversationRepository chatConversationRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final DocumentRepository documentRepository;
    private final CampusLocationRepository campusLocationRepository;

    @GetMapping("/profile")
    public String getAdminProfile(Authentication authentication) {
        return "Authenticated admin : " + authentication.getName();
    }

    @GetMapping("/users")
    public ResponseEntity<List<UserResponse>> getAllUsers() {
        List<UserResponse> users = userRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(u -> new UserResponse(u.getId(), u.getName(), u.getEmail(), u.getRole()))
                .collect(Collectors.toList());
        return ResponseEntity.ok(users);
    }

    @PutMapping("/users/{id}/role")
    public ResponseEntity<UserResponse> updateUserRole(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRoleRequest request,
            Authentication authentication) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));

        if (user.getEmail().equalsIgnoreCase(authentication.getName())) {
            throw new IllegalArgumentException("Admins cannot change their own role");
        }

        user.setRole(request.role());
        User updated = userRepository.save(user);
        return ResponseEntity.ok(new UserResponse(updated.getId(), updated.getName(), updated.getEmail(), updated.getRole()));
    }

    @DeleteMapping("/users/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id, Authentication authentication) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));

        if (user.getEmail().equalsIgnoreCase(authentication.getName())) {
            throw new IllegalArgumentException("Admins cannot delete their own active account");
        }

        userRepository.delete(user);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/analytics")
    public ResponseEntity<AdminAnalyticsResponse> getAnalytics() {
        long totalUsers = userRepository.count();
        long totalStudents = userRepository.findAll().stream().filter(u -> u.getRole() == Role.USER).count();
        long totalAdmins = totalUsers - totalStudents;

        long totalConversations = chatConversationRepository.count();
        long totalMessages = chatMessageRepository.count();
        long totalDocs = documentRepository.count();
        long processedDocs = documentRepository.findAll().stream().filter(d -> d.getStatus() == DocumentStatus.PROCESSED).count();
        long totalLocations = campusLocationRepository.count();

        // Retrieve last 10 user chat queries for analytics overview
        List<ChatMessage> recentUserMessages = chatMessageRepository.findAll(
                PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "createdAt"))
        ).getContent().stream()
                .filter(m -> "USER".equalsIgnoreCase(m.getRole().name()))
                .toList();

        DateTimeFormatter dtf = DateTimeFormatter.ofPattern("MMM dd, HH:mm");
        List<AdminAnalyticsResponse.FrequentQueryDto> queries = recentUserMessages.stream()
                .map(m -> new AdminAnalyticsResponse.FrequentQueryDto(
                        m.getContent(),
                        m.getCreatedAt() != null ? m.getCreatedAt().format(dtf) : "Recently"
                ))
                .collect(Collectors.toList());

        AdminAnalyticsResponse response = new AdminAnalyticsResponse(
                totalUsers,
                totalStudents,
                totalAdmins,
                totalConversations,
                totalMessages,
                totalDocs,
                processedDocs,
                totalLocations,
                queries
        );

        return ResponseEntity.ok(response);
    }
}
