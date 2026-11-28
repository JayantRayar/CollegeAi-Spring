package com.collegeai.backend.security;

import com.collegeai.backend.dto.ApiErrorResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.util.Set;

/**
 * Validates Origin and Referer headers on cookie-bearing state-changing endpoints
 * to provide robust defense against Cross-Site Request Forgery (CSRF).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 2)
public class CsrfOriginValidationFilter extends OncePerRequestFilter {

    @Value("${app.cors.allowed-origin:http://localhost:5173}")
    private String allowedOrigin;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final Set<String> COOKIE_AUTH_PATHS = Set.of(
            "/api/auth/refresh",
            "/api/auth/logout"
    );

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String path = request.getRequestURI();
        String method = request.getMethod();

        if (("POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method) || "DELETE".equalsIgnoreCase(method))
                && COOKIE_AUTH_PATHS.contains(path)) {

            String origin = request.getHeader("Origin");
            String referer = request.getHeader("Referer");

            boolean originValid = isValidOrigin(origin);
            boolean refererValid = isValidReferer(referer);

            if ((origin != null && !originValid) || (origin == null && referer != null && !refererValid)) {
                response.setStatus(HttpStatus.FORBIDDEN.value());
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                String json = "{\"status\":" + HttpStatus.FORBIDDEN.value()
                        + ",\"message\":\"Cross-site request blocked by CSRF origin verification.\",\"path\":\""
                        + path.replace("\"", "\\\"") + "\"}";
                response.getWriter().write(json);
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private boolean isValidOrigin(String origin) {
        if (origin == null || origin.isBlank()) {
            return false;
        }
        return isOriginMatching(origin);
    }

    private boolean isValidReferer(String referer) {
        if (referer == null || referer.isBlank()) {
            return false;
        }
        try {
            URI uri = URI.create(referer);
            String refOrigin = uri.getScheme() + "://" + uri.getAuthority();
            return isOriginMatching(refOrigin);
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isOriginMatching(String incoming) {
        if (allowedOrigin == null || allowedOrigin.isBlank()) {
            return true;
        }
        String cleanIncoming = incoming.trim().replaceAll("/+$", "");
        return java.util.Arrays.stream(allowedOrigin.split(","))
                .map(String::trim)
                .map(s -> s.replaceAll("/+$", ""))
                .filter(s -> !s.isEmpty())
                .anyMatch(s -> s.equalsIgnoreCase(cleanIncoming)
                        || ("https://" + s).equalsIgnoreCase(cleanIncoming)
                        || ("http://" + s).equalsIgnoreCase(cleanIncoming));
    }
}
