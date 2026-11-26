package com.collegeai.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

/**
 * Configuration for validating JWT tokens.
 */
@Configuration
public class JwtDecoderConfig {

    /**
     * Creates the JWT decoder using the same secret
     * that was used to sign the JWT.
     */
    @Bean
    public JwtDecoder jwtDecoder(
            @Value("${jwt.secret}") String secret) {

        if (secret == null || secret.trim().length() < 32) {
            throw new IllegalArgumentException(
                    "JWT secret must be at least 32 characters long for HmacSHA256 security."
            );
        }

        SecretKey secretKey = new SecretKeySpec(
                secret.getBytes(StandardCharsets.UTF_8),
                "HmacSHA256"
        );

        return NimbusJwtDecoder.withSecretKey(secretKey).build();
    }
}