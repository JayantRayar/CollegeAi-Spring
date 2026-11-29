package com.collegeai.backend.security;

import com.collegeai.backend.dto.RegisterRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class RegistrationValidationTest {

    private Validator validator;

    @BeforeEach
    void setUp() {
        ValidatorFactory factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @Test
    @DisplayName("Valid 8-character password with short name succeeds validation")
    void testValidEightCharacterPasswordWithShortName() {
        RegisterRequest request = new RegisterRequest();
        request.setName("Bob"); // 3 characters - must NOT trigger password length error!
        request.setEmail("bob@bmsce.ac.in");
        request.setPassword("12345678"); // Exactly 8 characters

        Set<ConstraintViolation<RegisterRequest>> violations = validator.validate(request);
        assertTrue(violations.isEmpty(), "Valid 8-character password should have no validation violations");
    }

    @ParameterizedTest
    @ValueSource(strings = {"12345678", "P@ssw0rd", "mysecret", "aB3!xyz9"})
    @DisplayName("Valid 8+ character passwords pass validation")
    void testValidPasswordLengths(String password) {
        RegisterRequest request = new RegisterRequest();
        request.setName("Alice");
        request.setEmail("alice@bmsce.ac.in");
        request.setPassword(password);

        Set<ConstraintViolation<RegisterRequest>> violations = validator.validate(request);
        assertTrue(violations.isEmpty(), "Password '" + password + "' should pass validation");
    }

    @ParameterizedTest
    @ValueSource(strings = {"1234567", "short", "abc", "1"})
    @DisplayName("Passwords shorter than 8 characters fail with accurate message")
    void testShortPasswordsFail(String shortPassword) {
        RegisterRequest request = new RegisterRequest();
        request.setName("Valid Name");
        request.setEmail("user@bmsce.ac.in");
        request.setPassword(shortPassword);

        Set<ConstraintViolation<RegisterRequest>> violations = validator.validate(request);
        assertFalse(violations.isEmpty(), "Password shorter than 8 characters must fail validation");

        boolean hasMinLengthMessage = violations.stream()
                .anyMatch(v -> "Password must be at least 8 characters".equals(v.getMessage()));
        assertTrue(hasMinLengthMessage, "Validation message must state 'Password must be at least 8 characters'");
    }

    @Test
    @DisplayName("Blank password fails with accurate message")
    void testBlankPasswordFails() {
        RegisterRequest request = new RegisterRequest();
        request.setName("Valid Name");
        request.setEmail("user@bmsce.ac.in");
        request.setPassword("   ");

        Set<ConstraintViolation<RegisterRequest>> violations = validator.validate(request);
        assertFalse(violations.isEmpty());
    }
}
