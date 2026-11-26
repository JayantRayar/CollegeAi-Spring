package com.collegeai.backend.security;

import com.collegeai.backend.dto.ApiErrorResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * In-memory sliding-window rate limiting filter for Spring Boot APIs.
 * Prevents credential stuffing, DDoS, and excessive LLM quota consumption.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class RateLimitingFilter extends OncePerRequestFilter {

    private static final int AUTH_LIMIT_PER_MINUTE = 15;
    private static final int AI_LIMIT_PER_MINUTE = 40;
    private static final int UPLOAD_LIMIT_PER_MINUTE = 10;
    private static final int GENERAL_LIMIT_PER_MINUTE = 150;
    private static final long WINDOW_MS = 60_000;

    private final Map<String, RequestWindow> rateLimits = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private long lastCleanup = System.currentTimeMillis();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        cleanupIfNecessary();

        String path = request.getRequestURI();
        String clientIp = getClientIp(request);

        int maxAllowed = GENERAL_LIMIT_PER_MINUTE;
        String bucketKeyPrefix = "gen:";

        if (path.startsWith("/api/auth/login") ||
            path.startsWith("/api/auth/register") ||
            path.startsWith("/api/auth/refresh")) {
            maxAllowed = AUTH_LIMIT_PER_MINUTE;
            bucketKeyPrefix = "auth:";
        } else if (path.startsWith("/api/chat") || path.startsWith("/api/voice")) {
            maxAllowed = AI_LIMIT_PER_MINUTE;
            bucketKeyPrefix = "ai:";
        } else if (path.startsWith("/api/admin/documents/upload")) {
            maxAllowed = UPLOAD_LIMIT_PER_MINUTE;
            bucketKeyPrefix = "upload:";
        }

        String key = bucketKeyPrefix + clientIp;
        long now = System.currentTimeMillis();

        RequestWindow window = rateLimits.compute(key, (k, existing) -> {
            if (existing == null || (now - existing.windowStartTime) > WINDOW_MS) {
                return new RequestWindow(now, new AtomicInteger(1));
            }
            existing.counter.incrementAndGet();
            return existing;
        });

        if (window.counter.get() > maxAllowed) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", "60");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);

            String json = "{\"status\":" + HttpStatus.TOO_MANY_REQUESTS.value()
                    + ",\"message\":\"Too many requests. Please slow down and try again later.\",\"path\":\""
                    + path.replace("\"", "\\\"") + "\"}";
            response.getWriter().write(json);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String getClientIp(HttpServletRequest request) {
        String xf = request.getHeader("X-Forwarded-For");
        if (xf != null && !xf.isBlank()) {
            return xf.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private synchronized void cleanupIfNecessary() {
        long now = System.currentTimeMillis();
        if (now - lastCleanup > 120_000) {
            rateLimits.entrySet().removeIf(entry -> (now - entry.getValue().windowStartTime) > WINDOW_MS);
            lastCleanup = now;
        }
    }

    private static class RequestWindow {
        final long windowStartTime;
        final AtomicInteger counter;

        RequestWindow(long windowStartTime, AtomicInteger counter) {
            this.windowStartTime = windowStartTime;
            this.counter = counter;
        }
    }
}
