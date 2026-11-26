package com.collegeai.backend.controller;

import com.collegeai.backend.dto.LoginRequest;
import com.collegeai.backend.dto.LoginResponse;
import com.collegeai.backend.dto.LoginResult;
import com.collegeai.backend.dto.RegisterRequest;
import com.collegeai.backend.dto.UserResponse;
import com.collegeai.backend.dto.VoiceChatRequest;
import com.collegeai.backend.dto.VoiceChatResponse;
import com.collegeai.backend.entity.Role;
import com.collegeai.backend.service.AuthService;
import com.collegeai.backend.voice.VoiceConversationService;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EndpointUnitTest {

    @Mock
    private AuthService authService;

    @Mock
    private VoiceConversationService voiceConversationService;

    @InjectMocks
    private AuthController authController;

    @InjectMocks
    private VoiceController voiceController;

    private HealthController healthController;

    @BeforeEach
    void setUp() {
        healthController = new HealthController();
    }

    @Test
    @DisplayName("GET /api/health returns running status message")
    void testHealthEndpoint() {
        String result = healthController.healthCheck();
        assertEquals("College Backend is running", result);
    }

    @Test
    @DisplayName("POST /api/auth/register returns 201 Created on valid input")
    void testRegisterEndpoint() {
        RegisterRequest request = new RegisterRequest();
        request.setName("Student");
        request.setEmail("student@bmsce.ac.in");
        request.setPassword("Password123!");

        UserResponse userResponse = new UserResponse(1L, "Student", "student@bmsce.ac.in", Role.USER);
        when(authService.register(any(RegisterRequest.class))).thenReturn(userResponse);

        ResponseEntity<UserResponse> response = authController.register(request);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("student@bmsce.ac.in", response.getBody().getEmail());
    }

    @Test
    @DisplayName("POST /api/auth/login returns 200 OK and token")
    void testLoginEndpoint() {
        LoginRequest request = new LoginRequest();
        request.setEmail("student@bmsce.ac.in");
        request.setPassword("Password123!");

        UserResponse userResponse = new UserResponse(1L, "Student", "student@bmsce.ac.in", Role.USER);
        LoginResponse loginResponse = new LoginResponse("mock-jwt-token", userResponse);
        LoginResult loginResult = new LoginResult(loginResponse, "mock-refresh-token");
        when(authService.login(any(LoginRequest.class))).thenReturn(loginResult);

        HttpServletResponse mockServletResponse = mock(HttpServletResponse.class);
        ResponseEntity<LoginResponse> response = authController.login(request, mockServletResponse);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("mock-jwt-token", response.getBody().getToken());
    }

    @Test
    @DisplayName("POST /api/voice/chat returns 200 OK with answer and answerType")
    void testVoiceChatEndpoint() {
        VoiceChatRequest request = new VoiceChatRequest();
        request.setQuestion("What branches are available at BMSCE?");

        VoiceChatResponse voiceResponse = new VoiceChatResponse(
                "BMSCE offers Computer Science, Electronics, Mechanical and Civil Engineering.",
                "COLLEGE_KNOWLEDGE"
        );
        when(voiceConversationService.processQuestion(any(String.class))).thenReturn(voiceResponse);

        ResponseEntity<VoiceChatResponse> response = voiceController.chat(request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("COLLEGE_KNOWLEDGE", response.getBody().getAnswerType());
        assertEquals("BMSCE offers Computer Science, Electronics, Mechanical and Civil Engineering.", response.getBody().getAnswer());
    }
}
