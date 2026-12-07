package com.briefready.backend.service;

import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.dto.AiExtractionResult;
import java.util.List;

/**
 * Abstraction for structured requirement extraction and bounded exact-quotation repair
 * via an external language model.
 */
public interface AiRequirementExtractor {

    record RepairCandidate(
        int index,
        String requirement,
        RequirementClassification classification,
        String failedQuote,
        String failureReason
    ) {
    }

    record RepairedQuotation(
        int index,
        String sourceQuote,
        String sourceContext
    ) {
    }

    AiExtractionResult extract(String rawText, ProjectType requestedProjectType);

    /**
     * Bounded single-pass quotation repair for extracted requirements that failed deterministic
     * source verification. Implementations must return exact contiguous substrings only or null
     * when unsupported; the backend Source Integrity Gate independently re-verifies every result.
     */
    default List<RepairedQuotation> repairQuotations(String rawText, List<RepairCandidate> failedCandidates) {
        return List.of();
    }
}
