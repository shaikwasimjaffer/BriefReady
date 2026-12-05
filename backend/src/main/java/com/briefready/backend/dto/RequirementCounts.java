package com.briefready.backend.dto;

/**
 * Summary counts of classified and verified requirements.
 */
public record RequirementCounts(
    long confirmed,
    long unclear,
    long missing,
    long verified,
    long unverified
) {
}
