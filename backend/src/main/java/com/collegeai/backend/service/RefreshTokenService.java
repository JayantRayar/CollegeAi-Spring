package com.collegeai.backend.service;

import com.collegeai.backend.entity.RefreshToken;
import com.collegeai.backend.entity.User;
import com.collegeai.backend.exception.InvalidRefreshTokenException;
import com.collegeai.backend.repository.RefreshTokenRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    private static final Logger logger = LoggerFactory.getLogger(RefreshTokenService.class);
    private static final long REFRESH_TOKEN_EXPIRATION_DAYS = 30;
    private static final long ROTATION_GRACE_PERIOD_MILLIS = 30_000L; // 30 second grace window for concurrent requests

    private final RefreshTokenRepository refreshTokenRepository;
    private final java.util.Map<String, Long> rotationGraceCache = new java.util.concurrent.ConcurrentHashMap<>();

    private final SecureRandom secureRandom =
            new SecureRandom();

    /**
     * Creates a new secure refresh token, hashes it using SHA-256,
     * and stores only the hash in the database.
     */
    public RefreshToken createRefreshToken(User user) {

        byte[] randomBytes = new byte[64];

        secureRandom.nextBytes(randomBytes);

        String rawToken =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(randomBytes);

        String hashedToken = hashToken(rawToken);

        RefreshToken refreshToken =
                new RefreshToken();

        refreshToken.setToken(hashedToken);
        refreshToken.setUser(user);

        refreshToken.setExpiresAt(
                LocalDateTime.now()
                        .plusDays(
                                REFRESH_TOKEN_EXPIRATION_DAYS
                        )
        );

        RefreshToken saved = refreshTokenRepository.save(
                refreshToken
        );
        saved.setRawToken(rawToken);
        return saved;
    }

    /**
     * Validates a refresh token by hashing the provided raw token
     * and querying the database for its hash.
     */
    public RefreshToken validateRefreshToken(String rawToken) {
        return validateRefreshTokenInternal(rawToken, false);
    }

    /**
     * Validates and locks the refresh token record with a pessimistic write lock
     * to eliminate race conditions during concurrent rotation requests.
     */
    public RefreshToken validateAndLockRefreshToken(String rawToken) {
        return validateRefreshTokenInternal(rawToken, true);
    }

    private RefreshToken validateRefreshTokenInternal(String rawToken, boolean forUpdate) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new InvalidRefreshTokenException(
                    "Invalid refresh token"
            );
        }

        String hashedToken = hashToken(rawToken);
        Optional<RefreshToken> optionalToken;

        if (forUpdate) {
            optionalToken = refreshTokenRepository.findByTokenForUpdate(hashedToken);
            if (optionalToken.isEmpty()) {
                optionalToken = refreshTokenRepository.findByTokenForUpdate(rawToken);
            }
        } else {
            optionalToken = refreshTokenRepository.findByToken(hashedToken);
            if (optionalToken.isEmpty()) {
                optionalToken = refreshTokenRepository.findByToken(rawToken);
            }
        }

        RefreshToken refreshToken = optionalToken
                .orElseThrow(() ->
                        new InvalidRefreshTokenException(
                                "Invalid refresh token"
                        )
                );

        if (refreshToken.isRevoked()) {
            Long rotatedAt = rotationGraceCache.get(hashedToken);
            if (rotatedAt == null) {
                rotatedAt = rotationGraceCache.get(rawToken);
            }
            if (rotatedAt != null && (System.currentTimeMillis() - rotatedAt) < ROTATION_GRACE_PERIOD_MILLIS) {
                logger.info("Refresh token presented within rotation grace window ({} ms ago) for user {}. Allowing concurrent rotation request.",
                        System.currentTimeMillis() - rotatedAt,
                        refreshToken.getUser() != null ? refreshToken.getUser().getEmail() : "unknown");
                return refreshToken;
            }

            logger.warn("Revoked refresh token presented for user {}. Possible token reuse attempt.",
                    refreshToken.getUser() != null ? refreshToken.getUser().getEmail() : "unknown");
            throw new InvalidRefreshTokenException(
                    "Invalid refresh token"
            );
        }

        if (refreshToken.getExpiresAt()
                .isBefore(LocalDateTime.now())) {

            throw new InvalidRefreshTokenException(
                    "Invalid refresh token"
            );
        }

        return refreshToken;
    }

    /**
     * Records a token in the rotation grace cache so that concurrent requests
     * from the same client session arriving within ROTATION_GRACE_PERIOD_MILLIS
     * do not trigger false-positive token reuse exceptions.
     */
    public void recordRotationGrace(RefreshToken refreshToken) {
        if (refreshToken != null && refreshToken.getToken() != null) {
            rotationGraceCache.put(refreshToken.getToken(), System.currentTimeMillis());
            cleanupExpiredGraceEntries();
        }
    }

    private void cleanupExpiredGraceEntries() {
        if (rotationGraceCache.size() > 500) {
            long now = System.currentTimeMillis();
            rotationGraceCache.entrySet().removeIf(entry -> now - entry.getValue() > 120_000L);
        }
    }

    /**
     * Revokes the existing refresh token.
     */
    public void revokeRefreshToken(
            RefreshToken refreshToken) {

        refreshToken.setRevoked(true);

        refreshTokenRepository.save(
                refreshToken
        );
    }

    /**
     * Computes a SHA-256 hash of the raw token.
     */
    public String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }
}
