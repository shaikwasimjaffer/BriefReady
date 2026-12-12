package com.briefready.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
        @NotBlank(message = "Name is required.")
        @Size(max = 120, message = "Name must not exceed 120 characters.")
        String name,
        @NotBlank(message = "Email is required.")
        @Email(message = "Provide a valid email address.")
        @Size(max = 255, message = "Email must not exceed 255 characters.")
        String email,
        @NotBlank(message = "Password is required.")
        @Size(min = 8, max = 128, message = "Password must be between 8 and 128 characters.")
        String password
    ) {
    }

    public record LoginRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Provide a valid email address.")
        String email,
        @NotBlank(message = "Password is required.")
        String password
    ) {
    }

    public record UserSummaryDto(
        UUID id,
        String email,
        String name,
        boolean demo,
        String role
    ) {
    }

    public record AuthMeResponse(
        boolean authenticated,
        UserSummaryDto user
    ) {
    }

    public record DemoConfigResponse(
        boolean enabled,
        String email,
        String password,
        String label,
        String notice
    ) {
    }
}
