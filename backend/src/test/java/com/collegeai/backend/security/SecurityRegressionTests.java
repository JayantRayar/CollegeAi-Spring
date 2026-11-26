package com.collegeai.backend.security;

import com.collegeai.backend.entity.RefreshToken;
import com.collegeai.backend.entity.User;
import com.collegeai.backend.exception.DocumentUploadException;
import com.collegeai.backend.exception.InvalidRefreshTokenException;
import com.collegeai.backend.repository.DocumentRepository;
import com.collegeai.backend.repository.RefreshTokenRepository;
import com.collegeai.backend.service.CloudinaryService;
import com.collegeai.backend.service.DocumentService;
import com.collegeai.backend.service.PdfDownloadService;
import com.collegeai.backend.service.RefreshTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class SecurityRegressionTests {

    // --- 1. Rate Limiting Tests ---
    @Test
    @DisplayName("RateLimitingFilter - Returns 429 when auth request rate exceeds limit")
    void testRateLimitingFilterAuthExceeded() throws ServletException, IOException {
        RateLimitingFilter filter = new RateLimitingFilter();
        FilterChain chain = mock(FilterChain.class);

        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/login");
        request.setRemoteAddr("198.51.100.10");

        // Send 15 allowed requests
        for (int i = 0; i < 15; i++) {
            MockHttpServletResponse response = new MockHttpServletResponse();
            filter.doFilter(request, response, chain);
            assertEquals(200, response.getStatus());
        }

        // 16th request must be rejected with 429 Too Many Requests
        MockHttpServletResponse rejectedResponse = new MockHttpServletResponse();
        filter.doFilter(request, rejectedResponse, chain);
        assertEquals(429, rejectedResponse.getStatus());
        assertEquals("60", rejectedResponse.getHeader("Retry-After"));
        assertTrue(rejectedResponse.getContentAsString().contains("Too many requests"));
    }

    // --- 2. CSRF Origin Validation Filter Tests ---
    @Test
    @DisplayName("CsrfOriginValidationFilter - Blocks cross-origin POST on cookie auth endpoints")
    void testCsrfOriginValidationFilterBlocksAttack() throws ServletException, IOException {
        CsrfOriginValidationFilter filter = new CsrfOriginValidationFilter();
        ReflectionTestUtils.setField(filter, "allowedOrigin", "http://localhost:5173");
        FilterChain chain = mock(FilterChain.class);

        MockHttpServletRequest evilRequest = new MockHttpServletRequest("POST", "/api/auth/refresh");
        evilRequest.addHeader("Origin", "http://evil-attacker-site.com");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(evilRequest, response, chain);

        assertEquals(403, response.getStatus());
        assertTrue(response.getContentAsString().contains("CSRF"));
        verify(chain, never()).doFilter(any(), any());
    }

    @Test
    @DisplayName("CsrfOriginValidationFilter - Allows requests with matching origin")
    void testCsrfOriginValidationFilterAllowsValidOrigin() throws ServletException, IOException {
        CsrfOriginValidationFilter filter = new CsrfOriginValidationFilter();
        ReflectionTestUtils.setField(filter, "allowedOrigin", "http://localhost:5173");
        FilterChain chain = mock(FilterChain.class);

        MockHttpServletRequest validRequest = new MockHttpServletRequest("POST", "/api/auth/refresh");
        validRequest.addHeader("Origin", "http://localhost:5173");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(validRequest, response, chain);

        assertEquals(200, response.getStatus());
        verify(chain, times(1)).doFilter(validRequest, response);
    }

    // --- 3. SSRF Defense Tests ---
    @Test
    @DisplayName("PdfDownloadService - Blocks SSRF attempts to localhost, cloud metadata, and non-http schemes")
    void testPdfDownloadServiceBlocksSsrf() {
        PdfDownloadService service = new PdfDownloadService();

        // Loopback / localhost SSRF
        assertThrows(SecurityException.class, () -> service.downloadPdf("http://localhost:8080/admin/documents"));
        assertThrows(SecurityException.class, () -> service.downloadPdf("http://127.0.0.1:8080/actuator"));

        // Cloud metadata SSRF (AWS/GCP/Azure)
        assertThrows(SecurityException.class, () -> service.downloadPdf("http://169.254.169.254/latest/meta-data/"));

        // Non-HTTP/HTTPS schemes
        assertThrows(SecurityException.class, () -> service.downloadPdf("file:///etc/passwd"));
        assertThrows(SecurityException.class, () -> service.downloadPdf("gopher://127.0.0.1:70/"));
    }

    // --- 4. Refresh Token Hashing & Rotation Tests ---
    @Test
    @DisplayName("RefreshTokenService - Stores SHA-256 hash at rest, never plaintext token")
    void testRefreshTokenHashedAtRest() {
        RefreshTokenRepository repository = mock(RefreshTokenRepository.class);
        RefreshTokenService service = new RefreshTokenService(repository);

        User user = new User();
        user.setId(1L);
        user.setEmail("student@bmsce.ac.in");

        when(repository.save(any(RefreshToken.class))).thenAnswer(i -> i.getArgument(0));

        RefreshToken token = service.createRefreshToken(user);

        assertNotNull(token.getRawToken(), "Raw token must be returned for cookie issuance");
        assertNotEquals(token.getRawToken(), token.getToken(), "Stored token must NOT equal raw plaintext token");
        assertEquals(64, token.getToken().length(), "Stored token must be a 64-char SHA-256 hex string");
        assertEquals(service.hashToken(token.getRawToken()), token.getToken());
    }

    @Test
    @DisplayName("RefreshTokenService - Rejects revoked tokens (token reuse protection)")
    void testRefreshTokenRevocationDetection() {
        RefreshTokenRepository repository = mock(RefreshTokenRepository.class);
        RefreshTokenService service = new RefreshTokenService(repository);

        RefreshToken revokedEntity = new RefreshToken();
        revokedEntity.setRevoked(true);
        revokedEntity.setExpiresAt(LocalDateTime.now().plusDays(10));
        revokedEntity.setToken(service.hashToken("valid-looking-token"));

        when(repository.findByToken(anyString())).thenReturn(Optional.of(revokedEntity));

        assertThrows(InvalidRefreshTokenException.class, () -> service.validateRefreshToken("valid-looking-token"));
    }

    // --- 5. Insecure File Upload Tests ---
    @Test
    @DisplayName("DocumentService - Rejects non-PDF files and files with spoofed extensions or missing magic bytes")
    void testDocumentUploadValidation() {
        DocumentRepository documentRepository = mock(DocumentRepository.class);
        CloudinaryService cloudinaryService = mock(CloudinaryService.class);
        DocumentService documentService = new DocumentService(documentRepository, cloudinaryService);

        // Missing PDF header signature (%PDF-)
        MockMultipartFile fakePdf = new MockMultipartFile(
                "file", "malicious.pdf", "application/pdf", "<html><body>malware</body></html>".getBytes()
        );
        assertThrows(DocumentUploadException.class, () -> documentService.uploadDocument(fakePdf));

        // Disallowed extension
        MockMultipartFile exeFile = new MockMultipartFile(
                "file", "script.sh", "application/x-sh", "#!/bin/bash\necho bad".getBytes()
        );
        assertThrows(DocumentUploadException.class, () -> documentService.uploadDocument(exeFile));
    }
}
