package com.collegeai.backend.controller;

import com.collegeai.backend.dto.*;
import com.collegeai.backend.entity.DocumentStatus;
import com.collegeai.backend.entity.MessageRole;
import com.collegeai.backend.entity.Role;
import com.collegeai.backend.entity.User;
import com.collegeai.backend.repository.*;
import com.collegeai.backend.service.CampusLocationService;
import com.collegeai.backend.service.ChatService;
import com.collegeai.backend.service.DocumentProcessingJobService;
import com.collegeai.backend.service.DocumentProcessingScheduler;
import com.collegeai.backend.service.DocumentProcessingService;
import com.collegeai.backend.service.DocumentService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class ProductionEndpointTests {

    // ChatController & Mocks
    @Mock
    private ChatService chatService;

    @InjectMocks
    private ChatController chatController;

    // DocumentController & AdminDocumentController & Mocks
    @Mock
    private DocumentService documentService;

    @Mock
    private DocumentProcessingJobService documentProcessingJobService;

    @Mock
    private DocumentProcessingService documentProcessingService;

    @Mock
    private DocumentProcessingScheduler documentProcessingScheduler;

    @InjectMocks
    private DocumentController documentController;

    @InjectMocks
    private AdminDocumentController adminDocumentController;

    // CampusLocationController & Mocks
    @Mock
    private CampusLocationService campusLocationService;

    @InjectMocks
    private CampusLocationController campusLocationController;

    // AdminController & Mocks
    @Mock
    private UserRepository userRepository;
    @Mock
    private ChatConversationRepository chatConversationRepository;
    @Mock
    private ChatMessageRepository chatMessageRepository;
    @Mock
    private DocumentRepository documentRepository;
    @Mock
    private CampusLocationRepository campusLocationRepository;

    @InjectMocks
    private AdminController adminController;

    // --- 1. Chat Endpoints ---
    @Test
    @DisplayName("POST /api/chat - Returns grounded college response")
    void testChatEndpoint() {
        ChatRequest request = new ChatRequest();
        request.setQuery("What are the admission rules?");

        Jwt jwt = mock(Jwt.class);
        when(jwt.getSubject()).thenReturn("student@bmsce.ac.in");

        ChatResponse mockResponse = new ChatResponse(
                101L,
                "Admissions are based on KCET/COMEDK merit ranks.",
                "COLLEGE_KNOWLEDGE",
                List.of(new ChatSource(1L, "bmsce_handbook.pdf", 5, 1, 0.95))
        );
        when(chatService.chat(any(ChatRequest.class), eq("student@bmsce.ac.in"))).thenReturn(mockResponse);

        ResponseEntity<ChatResponse> response = chatController.chat(request, jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("COLLEGE_KNOWLEDGE", response.getBody().getAnswerType());
        assertEquals(1, response.getBody().getSources().size());
        assertEquals("bmsce_handbook.pdf", response.getBody().getSources().get(0).getDocumentName());
    }

    @Test
    @DisplayName("GET /api/chat/conversations - Returns user conversation list")
    void testGetUserConversationsEndpoint() {
        Jwt jwt = mock(Jwt.class);
        when(jwt.getSubject()).thenReturn("student@bmsce.ac.in");

        ChatConversationResponse conv = new ChatConversationResponse(1L, "Admissions Info", OffsetDateTime.now(), OffsetDateTime.now());
        when(chatService.getUserConversations("student@bmsce.ac.in")).thenReturn(List.of(conv));

        ResponseEntity<List<ChatConversationResponse>> response = chatController.getUserConversations(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(1, response.getBody().size());
        assertEquals("Admissions Info", response.getBody().get(0).getTitle());
    }

    @Test
    @DisplayName("GET /api/chat/conversations/{id}/messages - Returns conversation messages")
    void testGetConversationMessagesEndpoint() {
        Jwt jwt = mock(Jwt.class);
        when(jwt.getSubject()).thenReturn("student@bmsce.ac.in");

        ChatMessageResponse msg = new ChatMessageResponse(1L, MessageRole.USER, "Hello", null, Collections.emptyList(), OffsetDateTime.now());
        when(chatService.getConversationMessages(1L, "student@bmsce.ac.in")).thenReturn(List.of(msg));

        ResponseEntity<List<ChatMessageResponse>> response = chatController.getConversationMessages(1L, jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(1, response.getBody().size());
        assertEquals(MessageRole.USER, response.getBody().get(0).getRole());
    }

    // --- 2. Admin Document Management Endpoints ---
    @Test
    @DisplayName("GET /api/admin/documents - Lists all documents")
    void testGetAllDocumentsEndpoint() {
        DocumentResponse doc = new DocumentResponse(
                1L, "bmsce_brochure.pdf", "PROCESSED", 1024L, LocalDateTime.now()
        );
        when(documentService.getAllDocuments()).thenReturn(List.of(doc));

        List<DocumentResponse> result = documentController.getAllDocuments();

        assertNotNull(result);
        assertEquals(1, result.size());
        assertEquals("bmsce_brochure.pdf", result.get(0).getDocumentName());
    }

    @Test
    @DisplayName("POST /api/admin/documents/upload - Uploads new document")
    void testUploadDocumentEndpoint() {
        MultipartFile mockFile = mock(MultipartFile.class);
        DocumentResponse doc = new DocumentResponse(
                2L, "campus_guide.pdf", "UPLOADED", 2048L, LocalDateTime.now()
        );
        when(documentService.uploadDocument(mockFile)).thenReturn(doc);

        DocumentResponse response = documentController.uploadDocument(mockFile);

        assertNotNull(response);
        assertEquals("UPLOADED", response.getStatus());
        assertEquals("campus_guide.pdf", response.getDocumentName());
    }

    @Test
    @DisplayName("DELETE /api/admin/documents/{id} - Deletes document and cleans up vectors")
    void testDeleteDocumentEndpoint() {
        doNothing().when(documentProcessingService).deleteDocument(1L);

        ResponseEntity<DocumentDeleteResponse> response = adminDocumentController.deleteDocument(1L);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("Document permanently deleted successfully.", response.getBody().getMessage());
        assertEquals(1L, response.getBody().getDocumentId());
    }

    // --- 3. Campus Location Endpoints ---
    @Test
    @DisplayName("GET /api/admin/campus-locations - Lists all campus locations")
    void testGetAllCampusLocationsEndpoint() {
        CampusLocationResponse loc = new CampusLocationResponse(
                1L, "Main Library", "Facility", "Central library",
                12.941, 77.565, "Admin Block", 2, LocalDateTime.now()
        );
        when(campusLocationService.getAllLocations()).thenReturn(List.of(loc));

        List<CampusLocationResponse> response = campusLocationController.getAllLocations();

        assertNotNull(response);
        assertEquals(1, response.size());
        assertEquals("Main Library", response.get(0).getName());
    }

    @Test
    @DisplayName("POST /api/admin/campus-locations - Creates new campus location")
    void testCreateCampusLocationEndpoint() {
        CampusLocationRequest req = new CampusLocationRequest();
        req.setName("Canteen");
        req.setCategory("Facility");
        req.setDescription("Campus cafeteria");
        req.setBuilding("Student Center");
        req.setFloor(0);

        CampusLocationResponse loc = new CampusLocationResponse(
                2L, "Canteen", "Facility", "Campus cafeteria",
                12.942, 77.566, "Student Center", 0, LocalDateTime.now()
        );
        when(campusLocationService.createLocation(any(CampusLocationRequest.class))).thenReturn(loc);

        CampusLocationResponse response = campusLocationController.createLocation(req);

        assertNotNull(response);
        assertEquals("Canteen", response.getName());
    }

    // --- 4. Admin User Management & Analytics Endpoints ---
    @Test
    @DisplayName("GET /api/admin/users - Lists registered users")
    void testGetAdminUsersEndpoint() {
        User u = new User();
        u.setId(10L);
        u.setName("Admin User");
        u.setEmail("admin@bmsce.ac.in");
        u.setRole(Role.ADMIN);

        when(userRepository.findAll(any(Sort.class))).thenReturn(List.of(u));

        ResponseEntity<List<UserResponse>> response = adminController.getAllUsers();

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(1, response.getBody().size());
        assertEquals("admin@bmsce.ac.in", response.getBody().get(0).getEmail());
        assertEquals(Role.ADMIN, response.getBody().get(0).getRole());
    }

    @Test
    @DisplayName("PUT /api/admin/users/{id}/role - Updates user role")
    void testUpdateUserRoleEndpoint() {
        User u = new User();
        u.setId(20L);
        u.setName("Student");
        u.setEmail("student@bmsce.ac.in");
        u.setRole(Role.USER);

        when(userRepository.findById(20L)).thenReturn(Optional.of(u));
        when(userRepository.save(any(User.class))).thenAnswer(i -> i.getArgument(0));

        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("admin@bmsce.ac.in");

        UpdateUserRoleRequest req = new UpdateUserRoleRequest(Role.ADMIN);
        ResponseEntity<UserResponse> response = adminController.updateUserRole(20L, req, auth);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(Role.ADMIN, response.getBody().getRole());
    }

    @Test
    @DisplayName("PUT /api/admin/users/{id}/role - Prevents admin from changing their own role")
    void testPreventAdminSelfRoleChange() {
        User u = new User();
        u.setId(20L);
        u.setName("Admin");
        u.setEmail("admin@bmsce.ac.in");
        u.setRole(Role.ADMIN);

        when(userRepository.findById(20L)).thenReturn(Optional.of(u));

        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("admin@bmsce.ac.in");

        UpdateUserRoleRequest req = new UpdateUserRoleRequest(Role.USER);
        assertThrows(IllegalArgumentException.class, () -> adminController.updateUserRole(20L, req, auth));
    }

    @Test
    @DisplayName("DELETE /api/admin/users/{id} - Prevents self-deletion of active admin account")
    void testPreventAdminSelfDeletion() {
        User u = new User();
        u.setId(5L);
        u.setEmail("superadmin@bmsce.ac.in");

        when(userRepository.findById(5L)).thenReturn(Optional.of(u));
        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("superadmin@bmsce.ac.in");

        assertThrows(IllegalArgumentException.class, () -> adminController.deleteUser(5L, auth));
    }

    @Test
    @DisplayName("GET /api/admin/analytics - Returns system metrics")
    void testGetAnalyticsEndpoint() {
        when(userRepository.count()).thenReturn(100L);
        when(userRepository.countByRole(Role.USER)).thenReturn(95L);
        when(chatConversationRepository.count()).thenReturn(50L);
        when(chatMessageRepository.count()).thenReturn(200L);
        when(documentRepository.count()).thenReturn(10L);
        when(documentRepository.countByStatus(DocumentStatus.PROCESSED)).thenReturn(8L);
        when(campusLocationRepository.count()).thenReturn(25L);
        when(chatMessageRepository.findByRoleOrderByCreatedAtDesc(eq(MessageRole.USER), any(Pageable.class)))
                .thenReturn(Collections.emptyList());

        ResponseEntity<AdminAnalyticsResponse> response = adminController.getAnalytics();

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(100L, response.getBody().totalUsers());
        assertEquals(50L, response.getBody().totalConversations());
        assertEquals(10L, response.getBody().totalDocuments());
        assertEquals(25L, response.getBody().totalCampusLocations());
    }
}
