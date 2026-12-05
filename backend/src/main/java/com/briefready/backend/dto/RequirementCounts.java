package com.briefready.backend.dto;

/**
 * Summary counts of AI-classified and server-verified requirements.
 */
public record RequirementCounts(
    long confirmed,
    long unclear,
    long missing,
    long verified,
    long positionCorrected,
    long unverified
) {
}
