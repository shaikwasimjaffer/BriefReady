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

    @Test
    void satisfiesBaselineEcommerceMobileAndRestApiWorkflowEndToEnd() {
        // Test 1: "Build a modern website quickly."
        String webRaw = "Build a modern website quickly.";
        when(aiExtractor.extract(webRaw, ProjectType.AUTO_DETECT)).thenReturn(new AiExtractionResult(
            "WEBSITE_WEB_APP",
            "HIGH",
            "Mentions website.",
            "Client wants a website with unclear modern design and quick timeline.",
            List.of(
                new ExtractedRequirement("Website", RequirementClassification.CONFIRMED, "website", null, null, "Confirmed product"),
                new ExtractedRequirement("Modern design style", RequirementClassification.UNCLEAR, "modern", null, null, "Subjective aesthetic"),
                new ExtractedRequirement("Quick delivery timeline", RequirementClassification.UNCLEAR, "quickly", null, null, "No deadline date")
            ),
            List.of(
                new VagueExpressionItem("modern", "No visual standard", "Share 2-3 visual references."),
                new VagueExpressionItem("quickly", "No target date", "Specify launch deadline.")
            ),
            List.of(),
            new AiDraftBrief("Client wants a website.", "Build a website.", "To be confirmed.", List.of(), List.of(), List.of("Build a website"), List.of("Website"), List.of(), List.of(), "To be confirmed.", "To be confirmed.")
        ));

        AnalysisResponse webResp = analysisService.analyze(new AnalysisRequest(webRaw, ProjectType.AUTO_DETECT));
        assertEquals(VerificationStatus.VERIFIED, webResp.requirements().get(0).sourceEvidence().verificationStatus());
        assertEquals(0, webResp.counts().positionCorrected());
        assertEquals(List.of("To be confirmed."), webResp.brief().technicalConstraints());
        assertEquals(1, webResp.deliverablesChecklist().size());
        assertEquals("Website", webResp.deliverablesChecklist().get(0).title());
        assertTrue(webResp.missingInformationChecklist().stream().anyMatch(m -> m.id().equals("web-audience")));
        assertTrue(webResp.clarificationQuestions().stream().anyMatch(q -> q.question().toLowerCase().contains("audience")));

        // Test 4: "Build a REST API for managing employee records."
        String apiRaw = "Build a REST API for managing employee records.";
        when(aiExtractor.extract(apiRaw, ProjectType.AUTO_DETECT)).thenReturn(new AiExtractionResult(
            "UNCERTAIN", // verify deterministic AUTO_DETECT fallback to API_BACKEND_SERVICE
            "LOW",
            "",
            "Client requested a REST API for managing employee records.",
            List.of(
                new ExtractedRequirement("REST API", RequirementClassification.CONFIRMED, "REST API", null, null, "API deliverable"),
                new ExtractedRequirement("Employee record management", RequirementClassification.CONFIRMED, "managing employee records", null, null, "Core CRUD capability")
            ),
            List.of(),
            List.of(),
            new AiDraftBrief("REST API.", "Build a REST API for managing employee records.", "Administrators", List.of("Employee record management"), List.of(), List.of(), List.of("REST API"), List.of(), List.of(), "To be confirmed.", "To be confirmed.")
        ));

        AnalysisResponse apiResp = analysisService.analyze(new AnalysisRequest(apiRaw, ProjectType.AUTO_DETECT));
        assertEquals("API / Backend Service", apiResp.resolvedProjectType());
        assertEquals(List.of("To be confirmed."), apiResp.brief().technicalConstraints());
        assertTrue(apiResp.brief().functionalRequirements().contains("Employee record management"));
        assertTrue(apiResp.missingInformationChecklist().stream().noneMatch(m -> m.id().startsWith("mobile-") || m.id().startsWith("web-")));
        assertTrue(apiResp.missingInformationChecklist().stream().anyMatch(m -> m.id().equals("api-contracts")));
    }

    @Test
    void satisfiesFullBaselineWebsiteRegressionChecklistWithoutDuplicatesOrMixedFields() {
        String rawText = "Build a modern website quickly.";
        when(aiExtractor.extract(rawText, ProjectType.AUTO_DETECT)).thenReturn(new AiExtractionResult(
            "WEBSITE_WEB_APP",
            "HIGH",
            "Explicitly mentions website.",
            "The client wants to build a modern website quickly. Website is confirmed; modern design and quick delivery remain unclear.",
            List.of(
                new ExtractedRequirement("Website", RequirementClassification.CONFIRMED, "website", null, null, "Explicitly stated deliverable"),
                new ExtractedRequirement("Modern design style", RequirementClassification.UNCLEAR, "modern", null, null, "No measurable visual criteria"),
                new ExtractedRequirement("Quick delivery expectation", RequirementClassification.UNCLEAR, "quickly", null, null, "No concrete deadline"),
                // AI model duplicate MISSING entries for Target users & Content ownership
                new ExtractedRequirement("Target users must be defined", RequirementClassification.MISSING, null, null, null, "Audience omitted"),
                new ExtractedRequirement("Content ownership and assets", RequirementClassification.MISSING, null, null, null, "Copy and assets omitted")
            ),
            List.of(
                new VagueExpressionItem("modern", "No visual standards provided", "Provide visual references"),
                new VagueExpressionItem("quickly", "No deadline provided", "Provide target completion date")
            ),
            List.of(
                new AiExtractionResult.AiCandidateQuestion(
                    "What is your target delivery date, and what specific visual style or design preferences do you have in mind for the website?",
                    "Clarifies schedule and design",
                    "Schedule and design remain undefined",
                    "timeline and design",
                    List.of(com.briefready.backend.domain.ImpactDimension.DELIVERY_TIMELINE)
                )
            ),
            new AiDraftBrief(
                "Build a website with unclear design and timeline expectations.",
                "Build a website.",
                "To be confirmed.",
                List.of(),
                List.of("Website must be modern"),
                List.of("Website"), // should be rejected from technical constraints
                List.of("Website", "Modern design", "Quick delivery"),
                List.of(),
                List.of(),
                "To be confirmed.",
                "Quick delivery"
            )
        ));

        AnalysisResponse resp = analysisService.analyze(new AnalysisRequest(rawText, ProjectType.AUTO_DETECT));

        // 1. Classifications & Verification
        assertEquals(1, resp.counts().confirmed());
        assertEquals(2, resp.counts().unclear());
        assertEquals(VerificationStatus.VERIFIED, resp.requirements().get(0).sourceEvidence().verificationStatus());
        assertEquals(VerificationStatus.VERIFIED, resp.requirements().get(1).sourceEvidence().verificationStatus());
        assertEquals(VerificationStatus.VERIFIED, resp.requirements().get(2).sourceEvidence().verificationStatus());

        // 2. Deliverables & Technical constraints
        assertEquals(1, resp.deliverablesChecklist().size());
        assertEquals("Website", resp.deliverablesChecklist().get(0).title());
        assertEquals("Confirmed", resp.deliverablesChecklist().get(0).status());
        assertEquals(List.of("To be confirmed."), resp.brief().technicalConstraints());

        // 3. Separated Design & Timeline in editable brief
        assertTrue(resp.brief().nonFunctionalRequirements().contains("Modern design is unclear."));
        assertTrue(resp.brief().nonFunctionalRequirements().contains("Specific visual standards and references are To be confirmed."));
        assertFalse(resp.brief().nonFunctionalRequirements().stream().anyMatch(n -> n.toLowerCase().contains("quick")));
        assertEquals(
            "The client requested quick delivery; actual deadline and delivery milestones are To be confirmed.",
            resp.brief().timelineAndMilestones()
        );

        // 4. Target audience deduplicated across missingInformationChecklist & brief.missingInformation
        long audienceCount = resp.brief().missingInformation().stream()
            .filter(m -> m.toLowerCase().contains("audience") || m.toLowerCase().contains("target users"))
            .count();
        assertEquals(1, audienceCount, "Target users / audience missing decision must not appear twice");

        // 5. Content ownership separated from dynamic data storage (not emitted for simple website)
        assertTrue(resp.missingInformationChecklist().stream().anyMatch(m -> m.id().equals("web-content-ownership")));
        assertFalse(resp.missingInformationChecklist().stream().anyMatch(m -> m.id().equals("web-dynamic-storage")));

        // 6. Auth is conditional (not HIGH priority) and compound timeline/design question is split
        assertTrue(resp.clarificationQuestions().stream()
            .filter(q -> q.question().toLowerCase().contains("strictly public") || q.question().toLowerCase().contains("restricted access"))
            .allMatch(q -> q.priority() != com.briefready.backend.domain.QuestionPriority.HIGH));
        assertFalse(resp.clarificationQuestions().stream().anyMatch(q ->
            q.question().toLowerCase().contains("delivery date") && q.question().toLowerCase().contains("visual")));
        assertTrue(resp.clarificationQuestions().stream().anyMatch(q -> q.question().toLowerCase().contains("delivery date")));
        assertTrue(resp.clarificationQuestions().stream().anyMatch(q -> q.question().toLowerCase().contains("modern design")));
    }

    @Test
    void repairsSkippedWordWebsiteQuoteOnceAndKeepsUnsupportedClaimsUnverified() {
        String rawText = "Build a modern website quickly.";
        when(aiExtractor.extract(rawText, ProjectType.AUTO_DETECT)).thenReturn(new AiExtractionResult(
            "WEBSITE_WEB_APP",
            "HIGH",
            "Mentions website.",
            "Website requested; modern design and quick timeline remain unclear.",
            List.of(
                // Model skipped "modern" -> fails initial strict substring verification
                new ExtractedRequirement("Website", RequirementClassification.CONFIRMED, "Build a website", null, null, "Core deliverable"),
                new ExtractedRequirement("Modern design style", RequirementClassification.UNCLEAR, "modern", null, null, "Subjective visual expectation"),
                new ExtractedRequirement("Quick delivery timeline", RequirementClassification.UNCLEAR, "quickly", null, null, "No deadline date"),
                // Fabricated item must STAY UNVERIFIED even after repair pass
                new ExtractedRequirement("Stripe billing", RequirementClassification.CONFIRMED, "Stripe payments", null, null, "Hallucinated integration")
            ),
            List.of(),
            List.of(),
            new AiDraftBrief("Build a website.", "Build a website.", "To be confirmed.", List.of(), List.of(), List.of(), List.of("Website"), List.of(), List.of(), "To be confirmed.", "To be confirmed.")
        ));

        when(aiExtractor.repairQuotations(org.mockito.ArgumentMatchers.eq(rawText), org.mockito.ArgumentMatchers.anyList()))
            .thenReturn(List.of(
                new AiRequirementExtractor.RepairedQuotation(0, "website", null),
                new AiRequirementExtractor.RepairedQuotation(3, "Stripe integration", null) // still not in rawText!
            ));

        AnalysisResponse resp = analysisService.analyze(new AnalysisRequest(rawText, ProjectType.AUTO_DETECT));

        // Exactly ONE bounded repair call was executed
        org.mockito.Mockito.verify(aiExtractor, org.mockito.Mockito.times(1))
            .repairQuotations(org.mockito.ArgumentMatchers.eq(rawText), org.mockito.ArgumentMatchers.anyList());

        // Candidate 0 recovered verbatim "website" -> VERIFIED & deliverable stays Confirmed
        assertEquals(VerificationStatus.VERIFIED, resp.requirements().get(0).sourceEvidence().verificationStatus());
        assertEquals("website", resp.requirements().get(0).sourceEvidence().sourceQuote());
        assertEquals(rawText.indexOf("website"), resp.requirements().get(0).sourceEvidence().sourceStart());
        assertEquals(1, resp.deliverablesChecklist().size());
        assertEquals("Website", resp.deliverablesChecklist().get(0).title());
        assertEquals("Confirmed", resp.deliverablesChecklist().get(0).status());

        // Candidate 3 fabricated quote stays UNVERIFIED (SourceIntegrityGateService was NOT weakened)
        assertEquals(VerificationStatus.UNVERIFIED, resp.requirements().get(3).sourceEvidence().verificationStatus());

        // Every VERIFIED quotation matches an exact contiguous substring
        for (var req : resp.requirements()) {
            if (req.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED) {
                int s = req.sourceEvidence().sourceStart();
                int e = req.sourceEvidence().sourceEnd();
                assertEquals(req.sourceEvidence().sourceQuote(), rawText.substring(s, e));
            }
        }
    }

    @Test
    void verifiesContiguousSubstringsAcrossAllFourPromptScenarios() {
        List<String> prompts = List.of(
            "Build a modern website quickly.",
            "Create an e-commerce website with user registration and Stripe payments.",
            "Develop a mobile application for students with attendance tracking.",
            "Build a REST API for managing employee records."
        );
        List<List<ExtractedRequirement>> extractions = List.of(
            List.of(
                new ExtractedRequirement("Website", RequirementClassification.CONFIRMED, "website", null, null, "Deliverable"),
                new ExtractedRequirement("Modern aesthetic", RequirementClassification.UNCLEAR, "modern", null, null, "Unclear"),
                new ExtractedRequirement("Quick timeline", RequirementClassification.UNCLEAR, "quickly", null, null, "Unclear")
            ),
            List.of(
                new ExtractedRequirement("E-commerce website", RequirementClassification.CONFIRMED, "e-commerce website", null, null, "Product"),
                new ExtractedRequirement("User registration", RequirementClassification.CONFIRMED, "user registration", null, null, "Auth"),
                new ExtractedRequirement("Stripe payments", RequirementClassification.CONFIRMED, "Stripe payments", null, null, "Billing")
            ),
            List.of(
                new ExtractedRequirement("Mobile application", RequirementClassification.CONFIRMED, "mobile application", null, null, "Platform"),
                new ExtractedRequirement("Target audience: students", RequirementClassification.CONFIRMED, "students", null, null, "Users"),
                new ExtractedRequirement("Attendance tracking", RequirementClassification.CONFIRMED, "attendance tracking", null, null, "Feature")
            ),
            List.of(
                new ExtractedRequirement("REST API", RequirementClassification.CONFIRMED, "REST API", null, null, "Service"),
                new ExtractedRequirement("Employee record management", RequirementClassification.CONFIRMED, "managing employee records", null, null, "Feature")
            )
        );

        for (int i = 0; i < prompts.size(); i++) {
            String raw = prompts.get(i);
            when(aiExtractor.extract(raw, ProjectType.AUTO_DETECT)).thenReturn(new AiExtractionResult(
                null, "HIGH", "", "", extractions.get(i), List.of(), List.of(), null
            ));
            AnalysisResponse resp = analysisService.analyze(new AnalysisRequest(raw, ProjectType.AUTO_DETECT));
            for (var vr : resp.requirements()) {
                assertEquals(VerificationStatus.VERIFIED, vr.sourceEvidence().verificationStatus());
                assertEquals(
                    vr.sourceEvidence().sourceQuote(),
                    raw.substring(vr.sourceEvidence().sourceStart(), vr.sourceEvidence().sourceEnd())
                );
            }

            // Semantic deliverables & audience assertions for e-commerce (index 1), mobile (index 2), and REST API (index 3)
            if (i == 1) {
                assertEquals(1, resp.deliverablesChecklist().size());
                assertEquals("E-commerce website", resp.deliverablesChecklist().get(0).title());
                assertEquals(List.of("User registration", "Stripe payments"), resp.deliverablesChecklist().get(0).includedFunctionalFeatures());
                assertTrue(resp.brief().functionalRequirements().contains("User registration"));
                assertTrue(resp.brief().functionalRequirements().contains("Stripe payments"));
            } else if (i == 2) {
                assertEquals(1, resp.deliverablesChecklist().size());
                assertEquals("Mobile application", resp.deliverablesChecklist().get(0).title());
                assertEquals(List.of("Attendance tracking"), resp.deliverablesChecklist().get(0).includedFunctionalFeatures());
                assertFalse(resp.deliverablesChecklist().stream().anyMatch(d -> d.title().toLowerCase().contains("students")));
                assertEquals("Target audience: students", resp.brief().targetUsers());
            } else if (i == 3) {
                assertEquals(1, resp.deliverablesChecklist().size());
                assertEquals("REST API", resp.deliverablesChecklist().get(0).title());
                assertEquals(List.of("Employee record management"), resp.deliverablesChecklist().get(0).includedFunctionalFeatures());
                assertEquals(List.of("Employee record management"), resp.brief().functionalRequirements());
            }
        }
    }

    @Test
    void filtersCrossProjectIrrelevantMissingEntriesAndAssignsSemanticCategoriesToAllRequirements() {
        String rawText = "Create an e-commerce website with user registration and Stripe payments.";
        when(aiExtractor.extract(rawText, ProjectType.AUTO_DETECT)).thenReturn(new AiExtractionResult(
            "WEBSITE_WEB_APP",
            "HIGH",
            "Explicitly mentions e-commerce website.",
            "Client wants an e-commerce website with user registration and Stripe payments.",
            List.of(
                new ExtractedRequirement("E-commerce website", RequirementClassification.CONFIRMED, "e-commerce website", null, null, "Primary deliverable"),
                new ExtractedRequirement("User registration", RequirementClassification.CONFIRMED, "user registration", null, null, "Account creation"),
                new ExtractedRequirement("Stripe payments", RequirementClassification.CONFIRMED, "Stripe payments", null, null, "Payment processing"),
                new ExtractedRequirement("Google Play store release", RequirementClassification.MISSING, null, null, null, "Cross-platform mobile noise")
            ),
            List.of(),
            List.of(),
            null
        ));

        AnalysisResponse resp = analysisService.analyze(new AnalysisRequest(rawText, ProjectType.AUTO_DETECT));

        assertEquals(com.briefready.backend.domain.SemanticCategory.PRIMARY_PROJECT_DELIVERABLE, resp.requirements().get(0).semanticCategory());
        assertEquals(com.briefready.backend.domain.SemanticCategory.FUNCTIONAL_REQUIREMENT, resp.requirements().get(1).semanticCategory());
        assertEquals(com.briefready.backend.domain.SemanticCategory.FUNCTIONAL_REQUIREMENT, resp.requirements().get(2).semanticCategory());
        assertFalse(resp.requirements().stream().anyMatch(r -> r.requirement().toLowerCase().contains("play store")));
    }

    @Test
    void disambiguatesMobileWebsiteVsNativeAppAndIsolatesCafeBusinessContextAcrossAllBenchmarkPrompts() {
        // Prompt 1: "hi i want a mobile website for cafe" even if AI misclassified MOBILE_APP and "Cafe" as functional/audience
        String cafePrompt = "hi i want a mobile website for cafe";
        when(aiExtractor.extract(cafePrompt, ProjectType.AUTO_DETECT)).thenReturn(new AiExtractionResult(
            "MOBILE_APP",
            "MEDIUM",
            "Incorrect AI guess",
            "Client wants a mobile website for cafe.",
            List.of(
                new ExtractedRequirement("Mobile website", RequirementClassification.CONFIRMED, "mobile website", null, null, "Requested digital deliverable"),
                new ExtractedRequirement("Cafe", RequirementClassification.CONFIRMED, "cafe", null, null, "Mistaken domain label", null, com.briefready.backend.domain.SemanticCategory.FUNCTIONAL_REQUIREMENT)
            ),
            List.of(),
            List.of(),
            null
        ));
        AnalysisResponse cafeResp = analysisService.analyze(new AnalysisRequest(cafePrompt, ProjectType.AUTO_DETECT));
        assertEquals("Website / Web Application", cafeResp.resolvedProjectType());
        assertEquals("HIGH", cafeResp.projectTypeConfidence());
        assertTrue(cafeResp.requirements().stream()
            .anyMatch(r -> r.requirement().equals("Cafe") && r.semanticCategory() == com.briefready.backend.domain.SemanticCategory.BUSINESS_CONTEXT));
        assertEquals(1, cafeResp.deliverablesChecklist().size());
        assertEquals("Mobile website", cafeResp.deliverablesChecklist().get(0).title());
        assertEquals(List.of("To be confirmed."), cafeResp.brief().functionalRequirements());
        assertEquals("To be confirmed.", cafeResp.brief().targetUsers());
        assertFalse(cafeResp.brief().deliverables().stream().anyMatch(d -> d.equalsIgnoreCase("Cafe (Confirmed)")));
        assertTrue(cafeResp.missingInformationChecklist().stream()
            .anyMatch(m -> m.id().equals("web-hospitality-optional") && "To be confirmed.".equals(m.status())));

        // Remaining 6 disambiguation & hospitality prompts
        List<String> benchmarkPrompts = List.of(
            "Build an Android application for a cafe.",
            "Create an iOS ordering app for a restaurant.",
            "Create a responsive mobile website for a bakery.",
            "Build a mobile-friendly website for a restaurant with online ordering.",
            "Build a website for a cafe with table reservations.",
            "Build a website for a cafe and allow customers to order food online."
        );
        List<List<ExtractedRequirement>> extractions = List.of(
            List.of(
                new ExtractedRequirement("Android application", RequirementClassification.CONFIRMED, "Android application", null, null, "Deliverable"),
                new ExtractedRequirement("Cafe", RequirementClassification.CONFIRMED, "cafe", null, null, "Business domain", null, com.briefready.backend.domain.SemanticCategory.BUSINESS_CONTEXT)
            ),
            List.of(
                new ExtractedRequirement("iOS ordering app", RequirementClassification.CONFIRMED, "iOS ordering app", null, null, "Deliverable"),
                new ExtractedRequirement("Food ordering", RequirementClassification.CONFIRMED, "ordering", null, null, "Feature"),
                new ExtractedRequirement("Restaurant", RequirementClassification.CONFIRMED, "restaurant", null, null, "Business domain", null, com.briefready.backend.domain.SemanticCategory.BUSINESS_CONTEXT)
            ),
            List.of(
                new ExtractedRequirement("Responsive mobile website", RequirementClassification.CONFIRMED, "responsive mobile website", null, null, "Deliverable"),
                new ExtractedRequirement("Bakery", RequirementClassification.CONFIRMED, "bakery", null, null, "Business domain", null, com.briefready.backend.domain.SemanticCategory.BUSINESS_CONTEXT)
            ),
            List.of(
                new ExtractedRequirement("Mobile-friendly website", RequirementClassification.CONFIRMED, "mobile-friendly website", null, null, "Deliverable"),
                new ExtractedRequirement("Online ordering", RequirementClassification.CONFIRMED, "online ordering", null, null, "Feature"),
                new ExtractedRequirement("Restaurant", RequirementClassification.CONFIRMED, "restaurant", null, null, "Business domain", null, com.briefready.backend.domain.SemanticCategory.BUSINESS_CONTEXT)
            ),
            List.of(
                new ExtractedRequirement("Website", RequirementClassification.CONFIRMED, "website", null, null, "Deliverable"),
                new ExtractedRequirement("Table reservations", RequirementClassification.CONFIRMED, "table reservations", null, null, "Feature"),
                new ExtractedRequirement("Cafe", RequirementClassification.CONFIRMED, "cafe", null, null, "Business domain", null, com.briefready.backend.domain.SemanticCategory.BUSINESS_CONTEXT)
            ),
            List.of(
                new ExtractedRequirement("Website", RequirementClassification.CONFIRMED, "website", null, null, "Deliverable"),
                new ExtractedRequirement("Customers", RequirementClassification.CONFIRMED, "customers", null, null, "Audience", null, com.briefready.backend.domain.SemanticCategory.TARGET_AUDIENCE),
                new ExtractedRequirement("Order food online", RequirementClassification.CONFIRMED, "order food online", null, null, "Feature"),
                new ExtractedRequirement("Cafe", RequirementClassification.CONFIRMED, "cafe", null, null, "Business domain", null, com.briefready.backend.domain.SemanticCategory.BUSINESS_CONTEXT)
            )
        );
        List<String> expectedTypes = List.of(
            "Mobile Application",
            "Mobile Application",
            "Website / Web Application",
            "Website / Web Application",
            "Website / Web Application",
            "Website / Web Application"
        );

        for (int i = 0; i < benchmarkPrompts.size(); i++) {
            String raw = benchmarkPrompts.get(i);
            when(aiExtractor.extract(raw, ProjectType.AUTO_DETECT)).thenReturn(new AiExtractionResult(
                null, "HIGH", "", "", extractions.get(i), List.of(), List.of(), null
            ));
            AnalysisResponse resp = analysisService.analyze(new AnalysisRequest(raw, ProjectType.AUTO_DETECT));
            assertEquals(expectedTypes.get(i), resp.resolvedProjectType(), "Prompt failed: " + raw);
            assertFalse(resp.deliverablesChecklist().stream()
                .anyMatch(d -> d.title().equalsIgnoreCase("Cafe") || d.title().equalsIgnoreCase("Restaurant") || d.title().equalsIgnoreCase("Bakery")));
            if (i <= 2) {
                assertEquals("To be confirmed.", resp.brief().targetUsers(), "Unstated audience must stay TBC for: " + raw);
            } else if (i == 5) {
                assertTrue(resp.brief().targetUsers().toLowerCase().contains("customer"));
                assertTrue(resp.brief().functionalRequirements().contains("Order food online"));
            }
        }
    }
}
