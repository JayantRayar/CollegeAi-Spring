package com.collegeai.backend.controller;

import com.collegeai.backend.dto.LoginResponse;
import com.collegeai.backend.dto.OAuthCodeExchangeRequest;
import com.collegeai.backend.dto.UserResponse;
import com.collegeai.backend.entity.RefreshToken;
import com.collegeai.backend.entity.User;
import com.collegeai.backend.repository.UserRepository;
import com.collegeai.backend.security.OAuth2AuthorizationCodeService;
import com.collegeai.backend.service.JwtService;
import com.collegeai.backend.service.RefreshTokenService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth/oauth")
@RequiredArgsConstructor
public class OAuthController {

    private static final long REFRESH_TOKEN_MAX_AGE_SECONDS =
            30L * 24 * 60 * 60;

    private final OAuth2AuthorizationCodeService authorizationCodeService;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;

    @Value("${app.cookie.secure:false}")
    private boolean cookieSecure;

    @Value("${app.cookie.same-site:Lax}")
    private String cookieSameSite;

    @PostMapping("/exchange")
    public ResponseEntity<LoginResponse> exchangeCode(
            @Valid @RequestBody OAuthCodeExchangeRequest request,
            HttpServletResponse response
    ) {

        // Validate and consume the temporary OAuth code.
        // The code can only be used once.
        String email =
                authorizationCodeService.consumeCode(
                        request.getCode()
                );

        // Invalid or expired code.
        if (email == null) {
            return ResponseEntity
                    .badRequest()
                    .build();
        }

        // Find the corresponding local user.
        User user =
                userRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new IllegalStateException(
                                        "OAuth user was not found in database"
                                )
                        );

        // Generate our application's JWT.
        String token =
                jwtService.generateToken(
                        user.getEmail(),
                        user.getRole()
                );

        // Generate and store long-lived refresh token.
        RefreshToken refreshTokenEntity =
                refreshTokenService.createRefreshToken(user);
        String refreshToken =
                refreshTokenEntity.getRawToken() != null
                        ? refreshTokenEntity.getRawToken()
                        : refreshTokenEntity.getToken();

        // Issue secure HttpOnly cookie for session refresh
        addRefreshTokenCookie(response, refreshToken);

        // Build the same response structure used by normal login.
        LoginResponse loginResponse =
                new LoginResponse(
                        token,
                        new UserResponse(
                                user.getId(),
                                user.getName(),
                                user.getEmail(),
                                user.getRole()
                        )
                );
        return ResponseEntity.ok(loginResponse);
    }

    private void addRefreshTokenCookie(
            HttpServletResponse response,
            String refreshToken) {

        ResponseCookie refreshTokenCookie =
                ResponseCookie
                        .from("refresh_token", refreshToken)
                        .httpOnly(true)
                        .secure(cookieSecure)
                        .path("/api/auth")
                        .maxAge(REFRESH_TOKEN_MAX_AGE_SECONDS)
                        .sameSite(cookieSameSite)
                        .build();

        response.addHeader(
                HttpHeaders.SET_COOKIE,
                refreshTokenCookie.toString()
        );
    }
}
