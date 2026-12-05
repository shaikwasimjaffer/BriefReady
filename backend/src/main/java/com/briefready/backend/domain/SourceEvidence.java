package com.briefready.backend.domain;

/**
 * Server-verified source provenance attached to a requirement.
 * Character positions are zero-based with an exclusive sourceEnd.
 */
public record SourceEvidence(
    String sourceQuote,
    Integer sourceStart,
    Integer sourceEnd,
    VerificationStatus verificationStatus,
    String verificationWarning
) {
}
