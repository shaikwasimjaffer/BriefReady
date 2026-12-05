package com.briefready.backend.domain;

/**
 * Deterministic backend verification outcome for a requirement's source quotation.
 */
public enum VerificationStatus {
    VERIFIED,
    POSITION_CORRECTED,
    UNVERIFIED,
    NOT_APPLICABLE
}
