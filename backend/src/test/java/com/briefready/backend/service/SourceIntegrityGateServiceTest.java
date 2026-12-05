package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.briefready.backend.domain.ExtractedRequirement;
import com.briefready.backend.domain.ProjectRequest;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.RequirementVerificationResponse;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class SourceIntegrityGateServiceTest {

    private SourceIntegrityGateService service;

    @BeforeEach
    void setUp() {
        service = new SourceIntegrityGateService();
    }

    @Test
    void verifiesValidExactQuotationWithMatchingPositions() {
        String raw = "Build a website where Users must be able to log in.";
        // "Users must be able to log in" -> index 22..50
        ExtractedRequirement req = new ExtractedRequirement(
            "User authentication",
            RequirementClassification.CONFIRMED,
            "Users must be able to log in",
            22,
            50,
            "Explicitly stated"
        );

        VerifiedRequirement result = service.verifySingle(raw, req);

        assertEquals(RequirementClassification.CONFIRMED, result.classification());
        assertEquals(VerificationStatus.VERIFIED, result.sourceEvidence().verificationStatus());
        assertEquals(22, result.sourceEvidence().sourceStart());
        assertEquals(50, result.sourceEvidence().sourceEnd());
        assertEquals("Users must be able to log in", raw.substring(22, 50));
        assertNull(result.sourceEvidence().verificationWarning());
    }

    @Test
    void calculatesCanonicalPositionsWhenPositionsAreOmitted() {
        String raw = "Build a modern website quickly.";
        ExtractedRequirement req = new ExtractedRequirement(
            "Design style",
            RequirementClassification.UNCLEAR,
            "modern",
            null,
            null,
            "Subjective design expectation"
        );

        VerifiedRequirement result = service.verifySingle(raw, req);

        assertEquals(RequirementClassification.UNCLEAR, result.classification());
        assertEquals(VerificationStatus.VERIFIED, result.sourceEvidence().verificationStatus());
        assertEquals(8, result.sourceEvidence().sourceStart());
        assertEquals(14, result.sourceEvidence().sourceEnd());
        assertNull(result.sourceEvidence().verificationWarning());
    }

    @Test
    void rejectsIncorrectQuotationNotPresentInOriginalRequest() {
        String raw = "Build a modern website quickly.";
        ExtractedRequirement req = new ExtractedRequirement(
            "Payment integration",
            RequirementClassification.CONFIRMED,
            "Stripe checkout required",
            0,
            24,
            "Inferred"
        );

        VerifiedRequirement result = service.verifySingle(raw, req);

        assertEquals(VerificationStatus.UNVERIFIED, result.sourceEvidence().verificationStatus());
        assertNull(result.sourceEvidence().sourceStart());
        assertNull(result.sourceEvidence().sourceEnd());
        assertNotNull(result.sourceEvidence().verificationWarning());
        assertTrue(result.sourceEvidence().verificationWarning().contains("does not appear verbatim"));
    }

    @Test
    void recalculatesCanonicalPositionsAndWarnsOnIncorrectPositions() {
        String raw = "Build a modern website quickly.";
        // "modern" is actually at [8, 14), but caller supplies [0, 5) ("Build")
        ExtractedRequirement req = new ExtractedRequirement(
            "Visual style",
            RequirementClassification.UNCLEAR,
            "modern",
            0,
            5,
            "Ambiguous design term"
        );

        VerifiedRequirement result = service.verifySingle(raw, req);

        assertEquals(VerificationStatus.POSITION_CORRECTED, result.sourceEvidence().verificationStatus());
        assertEquals(8, result.sourceEvidence().sourceStart());
        assertEquals(14, result.sourceEvidence().sourceEnd());
        assertNotNull(result.sourceEvidence().verificationWarning());
        assertTrue(result.sourceEvidence().verificationWarning().contains("canonical server positions"));
    }

    @Test
    void marksUnverifiableQuoteWithIncorrectOffsetsAsUnverified() {
        String raw = "Build a modern website quickly.";
        ExtractedRequirement req = new ExtractedRequirement(
            "Database",
            RequirementClassification.CONFIRMED,
            "PostgreSQL cluster",
            0,
            18,
            "Fabricated requirement"
        );

        VerifiedRequirement result = service.verifySingle(raw, req);

        assertEquals(VerificationStatus.UNVERIFIED, result.sourceEvidence().verificationStatus());
        assertNull(result.sourceEvidence().sourceStart());
        assertNull(result.sourceEvidence().sourceEnd());
    }

    @Test
    void rejectsPunctuationMismatchAgainstOriginalText() {
        String raw = "Need daily workout tracking, calorie monitoring, and weekly reports.";
        ExtractedRequirement punctuationMismatch = new ExtractedRequirement(
            "Daily workouts",
            RequirementClassification.CONFIRMED,
            "daily workout tracking;", // semicolon instead of comma
            null,
            null,
            "Punctuation altered"
        );

        VerifiedRequirement result = service.verifySingle(raw, punctuationMismatch);

        assertEquals(VerificationStatus.UNVERIFIED, result.sourceEvidence().verificationStatus());
    }

    @Test
    void marksDuplicateQuotationUnverifiedWhenPositionsCannotDisambiguate() {
        String raw = "Need a fast page and a fast checkout.";
        ExtractedRequirement req = new ExtractedRequirement(
            "Performance expectation",
            RequirementClassification.UNCLEAR,
            "fast",
            null,
            null,
            "No measurable latency target"
        );

        VerifiedRequirement result = service.verifySingle(raw, req);

        assertEquals(VerificationStatus.UNVERIFIED, result.sourceEvidence().verificationStatus());
        assertNull(result.sourceEvidence().sourceStart());
        assertNull(result.sourceEvidence().sourceEnd());
        assertNotNull(result.sourceEvidence().verificationWarning());
        assertTrue(result.sourceEvidence().verificationWarning().contains("multiple times"));
    }

    @Test
    void rejectsMissingSourceEvidenceForConfirmedAndUnclear() {
        String raw = "Build a modern website quickly.";
        ExtractedRequirement missingQuote = new ExtractedRequirement(
            "User accounts",
            RequirementClassification.CONFIRMED,
            "   ",
            null,
            null,
            "No quote supplied"
        );

        VerifiedRequirement result = service.verifySingle(raw, missingQuote);

        assertEquals(VerificationStatus.UNVERIFIED, result.sourceEvidence().verificationStatus());
        assertNull(result.sourceEvidence().sourceStart());
        assertNull(result.sourceEvidence().sourceEnd());
        assertNotNull(result.sourceEvidence().verificationWarning());
    }

    @Test
    void supportsMissingClassificationWithoutSourceQuote() {
        ProjectRequest request = new ProjectRequest("Build a modern website quickly.");
        ExtractedRequirement missingReq = new ExtractedRequirement(
            "Delivery deadline",
            RequirementClassification.MISSING,
            null,
            null,
            null,
            "No date specified"
        );

        RequirementVerificationResponse response = service.verifyAll(request, List.of(missingReq));

        assertEquals(1, response.verifiedRequirements().size());
        VerifiedRequirement verified = response.verifiedRequirements().get(0);
        assertEquals(RequirementClassification.MISSING, verified.classification());
        assertEquals(VerificationStatus.NOT_APPLICABLE, verified.sourceEvidence().verificationStatus());
        assertNull(verified.sourceEvidence().sourceStart());
        assertNull(verified.sourceEvidence().sourceEnd());
        assertNull(verified.sourceEvidence().verificationWarning());
        assertEquals(0, response.verifiedCount());
        assertEquals(0, response.unverifiedCount());
    }

    @Test
    void rejectsNullOrBlankProjectRequest() {
        ExtractedRequirement req = new ExtractedRequirement(
            "Website",
            RequirementClassification.CONFIRMED,
            "website",
            null,
            null,
            null
        );

        assertThrows(IllegalArgumentException.class, () -> service.verifyAll(null, List.of(req)));
        assertThrows(IllegalArgumentException.class, () -> service.verifyAll(new ProjectRequest("   "), List.of(req)));
        assertThrows(
            IllegalArgumentException.class,
            () -> service.verifyAll(new ProjectRequest("a".repeat(ProjectRequest.MAX_TEXT_LENGTH + 1)), List.of(req))
        );
    }

    @Test
    void verifiesUnicodeAndPunctuationWithExactWhitespacePreservation() {
        String raw = "Budget cap: ₹50,000 — “quick” turnaround;\n  line two.";
        String quote = "₹50,000 — “quick”";
        int expectedStart = raw.indexOf(quote);
        int expectedEnd = expectedStart + quote.length();

        ExtractedRequirement req = new ExtractedRequirement(
            "Budget ceiling",
            RequirementClassification.CONFIRMED,
            quote,
            null,
            null,
            "Budget stated in INR"
        );

        VerifiedRequirement result = service.verifySingle(raw, req);

        assertEquals(VerificationStatus.VERIFIED, result.sourceEvidence().verificationStatus());
        assertEquals(expectedStart, result.sourceEvidence().sourceStart());
        assertEquals(expectedEnd, result.sourceEvidence().sourceEnd());
        assertEquals(quote, raw.substring(result.sourceEvidence().sourceStart(), result.sourceEvidence().sourceEnd()));

        // Extra whitespace breaks exact verbatim match
        ExtractedRequirement whitespaceMismatch = new ExtractedRequirement(
            "Line two",
            RequirementClassification.CONFIRMED,
            "line two. ",
            null,
            null,
            "Trailing space added"
        );
        VerifiedRequirement mismatchResult = service.verifySingle(raw, whitespaceMismatch);
        assertEquals(VerificationStatus.UNVERIFIED, mismatchResult.sourceEvidence().verificationStatus());
    }
}
