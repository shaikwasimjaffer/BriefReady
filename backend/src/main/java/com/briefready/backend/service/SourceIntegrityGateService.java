package com.briefready.backend.service;

import com.briefready.backend.domain.ExtractedRequirement;
import com.briefready.backend.domain.ProjectRequest;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SourceEvidence;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.RequirementVerificationResponse;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Deterministic Source Integrity Gate verifying extracted requirements against the
 * preserved original client request using zero-based inclusive start and exclusive end
 * UTF-16 code-unit positions.
 */
@Service
public class SourceIntegrityGateService {

    public RequirementVerificationResponse verifyAll(
        ProjectRequest projectRequest,
        List<ExtractedRequirement> requirements
    ) {
        validateProjectRequest(projectRequest);
        if (requirements == null) {
            throw new IllegalArgumentException("Requirements list must not be null.");
        }

        String rawText = projectRequest.rawText();
        List<VerifiedRequirement> verified = requirements.stream()
            .map(req -> verifySingle(rawText, req))
            .toList();

        long verifiedCount = verified.stream()
            .filter(v -> v.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED
                || v.sourceEvidence().verificationStatus() == VerificationStatus.POSITION_CORRECTED)
            .count();
        long unverifiedCount = verified.stream()
            .filter(v -> v.sourceEvidence().verificationStatus() == VerificationStatus.UNVERIFIED)
            .count();

        return new RequirementVerificationResponse(rawText, verified, verifiedCount, unverifiedCount);
    }

    public VerifiedRequirement verifySingle(String rawText, ExtractedRequirement requirement) {
        validateRawText(rawText);
        if (requirement == null) {
            throw new IllegalArgumentException("Extracted requirement must not be null.");
        }
        if (requirement.classification() == null) {
            throw new IllegalArgumentException("Requirement classification must not be null.");
        }

        SourceEvidence evidence = switch (requirement.classification()) {
            case MISSING -> new SourceEvidence(null, null, null, VerificationStatus.NOT_APPLICABLE, null);
            case CONFIRMED, UNCLEAR -> verifyQuotedEvidence(rawText, requirement);
        };

        return new VerifiedRequirement(
            requirement.requirement(),
            requirement.classification(),
            evidence,
            requirement.reason(),
            requirement.semanticCategory()
        );
    }

    private SourceEvidence verifyQuotedEvidence(String rawText, ExtractedRequirement requirement) {
        String quote = requirement.sourceQuote();
        if (quote == null || quote.isBlank()) {
            return new SourceEvidence(
                quote,
                null,
                null,
                VerificationStatus.UNVERIFIED,
                "Source quotation is missing or blank; requirement cannot be verified against the original request."
            );
        }

        List<Integer> occurrences = findOccurrences(rawText, quote);
        if (occurrences.isEmpty()) {
            return new SourceEvidence(
                quote,
                null,
                null,
                VerificationStatus.UNVERIFIED,
                "Source quotation does not appear verbatim in the original request."
            );
        }

        Integer suppliedStart = requirement.sourceStart();
        Integer suppliedEnd = requirement.sourceEnd();
        boolean hasBothPositions = suppliedStart != null && suppliedEnd != null;
        boolean hasPartialPosition = (suppliedStart != null) ^ (suppliedEnd != null);

        if (hasBothPositions && isValidSpan(rawText, quote, suppliedStart, suppliedEnd)) {
            return new SourceEvidence(quote, suppliedStart, suppliedEnd, VerificationStatus.VERIFIED, null);
        }

        if (occurrences.size() == 1) {
            int canonicalStart = occurrences.get(0);
            int canonicalEnd = canonicalStart + quote.length();
            boolean suppliedInaccurate = hasBothPositions || hasPartialPosition;
            if (suppliedInaccurate) {
                return new SourceEvidence(
                    quote,
                    canonicalStart,
                    canonicalEnd,
                    VerificationStatus.POSITION_CORRECTED,
                    "Model-supplied offsets did not match; canonical server positions were calculated."
                );
            }
            return new SourceEvidence(quote, canonicalStart, canonicalEnd, VerificationStatus.VERIFIED, null);
        }

        // Case 3: Repeated quotation — never guess an arbitrary occurrence.
        // Only resolve when no contradictory offsets exist and sourceContext uniquely identifies one occurrence.
        boolean suppliedInaccurate = hasBothPositions || hasPartialPosition;
        if (!suppliedInaccurate) {
            Integer disambiguatedStart = resolveByUniqueContext(rawText, quote, requirement.sourceContext());
            if (disambiguatedStart != null) {
                return new SourceEvidence(
                    quote,
                    disambiguatedStart,
                    disambiguatedStart + quote.length(),
                    VerificationStatus.VERIFIED,
                    null
                );
            }
        }

        return new SourceEvidence(
            quote,
            null,
            null,
            VerificationStatus.UNVERIFIED,
            "Source quotation appears multiple times in the original request and context could not disambiguate the match; human review required."
        );
    }

    private Integer resolveByUniqueContext(String rawText, String quote, String sourceContext) {
        if (sourceContext == null || sourceContext.isBlank() || sourceContext.length() <= quote.length()) {
            return null;
        }
        List<Integer> contextOccurrences = findOccurrences(rawText, sourceContext);
        if (contextOccurrences.size() != 1) {
            return null;
        }
        List<Integer> quoteWithinContext = findOccurrences(sourceContext, quote);
        if (quoteWithinContext.size() != 1) {
            return null;
        }
        int candidateStart = contextOccurrences.get(0) + quoteWithinContext.get(0);
        return isValidSpan(rawText, quote, candidateStart, candidateStart + quote.length())
            ? candidateStart
            : null;
    }

    private boolean isValidSpan(String rawText, String quote, int start, int end) {
        if (start < 0 || end > rawText.length() || start >= end) {
            return false;
        }
        return rawText.substring(start, end).equals(quote);
    }

    private List<Integer> findOccurrences(String rawText, String quote) {
        List<Integer> indices = new ArrayList<>();
        int index = rawText.indexOf(quote);
        while (index >= 0) {
            indices.add(index);
            index = rawText.indexOf(quote, index + 1);
        }
        return indices;
    }

    private void validateProjectRequest(ProjectRequest projectRequest) {
        if (projectRequest == null) {
            throw new IllegalArgumentException("Original project request must not be null.");
        }
        validateRawText(projectRequest.rawText());
    }

    private void validateRawText(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            throw new IllegalArgumentException("Original project request text must not be null or blank.");
        }
        if (rawText.length() > ProjectRequest.MAX_TEXT_LENGTH) {
            throw new IllegalArgumentException(
                "Original project request text must not exceed " + ProjectRequest.MAX_TEXT_LENGTH + " characters."
            );
        }
    }
}
