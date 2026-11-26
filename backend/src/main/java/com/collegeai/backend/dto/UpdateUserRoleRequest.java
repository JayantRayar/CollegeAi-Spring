package com.collegeai.backend.dto;

import com.collegeai.backend.entity.Role;
import jakarta.validation.constraints.NotNull;

public record UpdateUserRoleRequest(
        @NotNull(message = "Role must not be null")
        Role role
) {}
