package com.briefready.backend.dto;

import com.briefready.backend.domain.VerifiedRequirement;
import java.util.List;

/**
 * Response payload containing the preserved original request and server-verified requirements.
 */
public record RequirementVerificationResponse(
    String originalRequest,
    List<VerifiedRequirement> verifiedRequirements,
    long verifiedCount,
    long unverifiedCount
) {
}
