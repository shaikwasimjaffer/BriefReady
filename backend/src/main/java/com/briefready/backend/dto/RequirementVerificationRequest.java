package com.briefready.backend.dto;

import com.briefready.backend.domain.ExtractedRequirement;
import com.briefready.backend.domain.ProjectRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Request payload for verifying extracted requirements against the preserved original request.
 */
public record RequirementVerificationRequest(
    @NotNull(message = "Project request is required.")
    @Valid
    ProjectRequest projectRequest,

    @NotNull(message = "Requirements list is required.")
    @Size(max = 100, message = "At most 100 requirements may be verified per request.")
    List<@Valid ExtractedRequirement> requirements
) {
}
