package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.briefready.backend.domain.ExtractedRequirement;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VagueExpressionItem;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.dto.AiExtractionResult;
import com.briefready.backend.dto.AiExtractionResult.AiDraftBrief;
import com.briefready.backend.dto.AnalysisRequest;
import com.briefready.backend.dto.AnalysisResponse;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class RequirementAnalysisServiceTest {

    private AiRequirementExtractor aiExtractor;
    private RequirementAnalysisService analysisService;

    @BeforeEach
    void setUp() {
        aiExtractor = mock(AiRequirementExtractor.class);
        analysisService = new RequirementAnalysisService(
            aiExtractor,
            new SourceIntegrityGateService(),
            new MissingInformationChecklistService(),
            new QuestionPrioritisationService(),
            new BriefAssemblyService()
        );
    }

    @Test
    void orchestratesFullPipelineAndVerifiesSourceEvidenceDeterministically() {
        String rawText = "Build a modern website quickly with appointment booking.";
        AiExtractionResult aiResult = new AiExtractionResult(
            "WEBSITE_WEB_APP",
            "HIGH",
            "Mentions website.",
            "Client wants a website with appointment booking.",
            List.of(
                new ExtractedRequirement(
                    "Appointment booking",
                    RequirementClassification.CONFIRMED,
                    "appointment booking",
                    36,
                    55,
                    "Explicitly stated"
                ),
                new ExtractedRequirement(
                    "Modern design",
                    RequirementClassification.UNCLEAR,
                    "modern",
                    0,
                    3, // intentionally wrong offsets
                    "Subjective design term"
                ),
                new ExtractedRequirement(
                    "Payment gateway",
                    RequirementClassification.CONFIRMED,
                    "Stripe checkout", // fabricated quote
                    0,
                    15,
                    "Inferred"
                )
            ),
            List.of(new VagueExpressionItem("modern", "No visual standard", "Share 2-3 reference sites.")),
            List.of(),
            new AiDraftBrief(
                "Website with appointment booking.",
                "Launch appointment booking website.",
                "Patients",
                List.of("Appointment booking"),
                List.of(),
                List.of(),
                List.of("Appointment booking module"),
                List.of(),
                List.of(),
                "",
                ""
            )
        );

        when(aiExtractor.extract(rawText, ProjectType.AUTO_DETECT)).thenReturn(aiResult);

        AnalysisResponse response = analysisService.analyze(new AnalysisRequest(rawText, ProjectType.AUTO_DETECT));

        assertEquals(rawText, response.originalRequest());
        assertEquals("Website / Web Application", response.resolvedProjectType());
        assertEquals(2, response.counts().confirmed());
        assertEquals(1, response.counts().unclear());
        assertEquals(2, response.counts().verified());
        assertEquals(1, response.counts().positionCorrected());
        assertEquals(1, response.counts().unverified());

        // Offset discrepancy on "modern" recalculated to [8, 14) with POSITION_CORRECTED
        assertEquals(VerificationStatus.POSITION_CORRECTED, response.requirements().get(1).sourceEvidence().verificationStatus());
        assertEquals(8, response.requirements().get(1).sourceEvidence().sourceStart());
        assertEquals(14, response.requirements().get(1).sourceEvidence().sourceEnd());
        assertNotNull(response.requirements().get(1).sourceEvidence().verificationWarning());

        // Fabricated quote marked UNVERIFIED; checklist items stay distinct from AI missing count
        assertEquals(VerificationStatus.UNVERIFIED, response.requirements().get(2).sourceEvidence().verificationStatus());
        assertEquals(0, response.counts().missing());
        assertFalse(response.missingInformationChecklist().isEmpty());
        assertTrue(response.brief().confirmedRequirements().contains("Appointment booking"));
        assertEquals("To be confirmed.", response.brief().timelineAndMilestones());
    }
}
