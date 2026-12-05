package com.briefready.backend.dto;

import com.briefready.backend.domain.ProjectRequest;
import com.briefready.backend.domain.ProjectType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Request payload for full AI-assisted, evidence-grounded requirement analysis.
 */
public record AnalysisRequest(
    @NotBlank(message = "Project request text must not be blank.")
    @Size(
        max = ProjectRequest.MAX_TEXT_LENGTH,
        message = "Project request text must not exceed " + ProjectRequest.MAX_TEXT_LENGTH + " characters."
    )
    String rawText,

    @NotNull(message = "Project type must not be null.")
    ProjectType projectType
) {
}
