package com.collegeai.backend.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.Arrays;

/**
 * Startup validation to eliminate insecure default secrets and verify deployment-readiness.
 */
@Component
public class EnvironmentValidationConfig {

    private static final Logger logger = LoggerFactory.getLogger(EnvironmentValidationConfig.class);
    private static final String DEFAULT_INSECURE_SECRET = "default_jwt_secret_key_minimum_32_characters_for_hmac_sha256";

    private final Environment environment;

    @Value("${jwt.secret}")
    private String jwtSecret;

    @Value("${spring.ai.google.genai.embedding.api-key:${spring.ai.google.genai.api-key:${GEMINI_API_KEY:dummy_gemini_key}}}")
    private String geminiApiKey;

    @Value("${app.cookie.secure:false}")
    private boolean cookieSecure;

    @Value("${app.cors.allowed-origin:http://localhost:5173}")
    private String allowedOrigins;

    public EnvironmentValidationConfig(Environment environment) {
        this.environment = environment;
    }

    @PostConstruct
    public void validateEnvironment() {
        boolean isProduction = Arrays.stream(environment.getActiveProfiles())
                .anyMatch(p -> p.equalsIgnoreCase("prod") || p.equalsIgnoreCase("production"))
                || "production".equalsIgnoreCase(System.getenv("ENVIRONMENT"))
                || "prod".equalsIgnoreCase(System.getenv("ENVIRONMENT"));

        // 1. Validate JWT Secret
        if (jwtSecret == null || jwtSecret.trim().length() < 32) {
            throw new IllegalStateException("FATAL: 'jwt.secret' must be at least 32 characters long for HmacSHA256.");
        }

        if (DEFAULT_INSECURE_SECRET.equals(jwtSecret.trim())) {
            if (isProduction) {
                throw new IllegalStateException(
                        "FATAL: Insecure default JWT secret cannot be used in production! Set the 'JWT_SECRET' environment variable."
                );
            } else {
                logger.warn("[SECURITY WARNING] Running with development default JWT secret. Set 'JWT_SECRET' for production deployments.");
            }
        }

        // 2. Validate Gemini API Key
        if ("dummy_gemini_key".equals(geminiApiKey) || geminiApiKey.isBlank()) {
            logger.warn("[DEPLOYMENT NOTICE] 'GEMINI_API_KEY' is not configured. Generative AI will operate in fallback mode.");
        } else {
            logger.info("Generative AI credentials configured successfully.");
        }

        // 3. Validate Production Cookie & CORS Settings
        if (isProduction) {
            if (!cookieSecure) {
                logger.warn("[SECURITY WARNING] 'app.cookie.secure' is set to false in a production environment. HTTPS requires Secure cookies.");
            }
            if (allowedOrigins.contains("localhost") || allowedOrigins.contains("127.0.0.1")) {
                logger.warn("[SECURITY NOTICE] Allowed CORS origins contain localhost in production: '{}'", allowedOrigins);
            }
        }

        logger.info("Environment configuration validation completed (productionMode={}).", isProduction);
    }
}
