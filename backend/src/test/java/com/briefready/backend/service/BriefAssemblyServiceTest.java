package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SourceEvidence;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.AiExtractionResult.AiDraftBrief;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class BriefAssemblyServiceTest {

    private BriefAssemblyService service;

    @BeforeEach
    void setUp() {
        service = new BriefAssemblyService();
    }

    @Test
    void preventsUngroundedPersonsTimelinesDependenciesAcceptanceAndAssumptionsFromEnteringBrief() {
        String rawText = "I want to build an Android fitness application. Users track daily workouts. Clean and simple interface.";
        VerifiedRequirement androidConfirmed = confirmed("Android platform", "Android fitness application");
        VerifiedRequirement workoutsConfirmed = confirmed("Daily workout tracking", "track daily workouts");
        VerifiedRequirement cleanSimpleUnclear = new VerifiedRequirement(
            "Clean and simple interface",
            RequirementClassification.UNCLEAR,
            new SourceEvidence("Clean and simple interface", 73, 99, VerificationStatus.VERIFIED, null),
            "Subjective UI expectation"
        );
        VerifiedRequirement unverifiedClaim = new VerifiedRequirement(
            "Stripe billing",
            RequirementClassification.CONFIRMED,
            new SourceEvidence("Stripe billing", null, null, VerificationStatus.UNVERIFIED, "Not found"),
            "Hallucinated"
        );

        AiDraftBrief aiDraft = new AiDraftBrief(
            "Android fitness app for daily workouts.",
            "Track daily workouts.",
            "Athletes and personal trainers", // ungrounded invented persona
            List.of("Daily workout tracking"),
            List.of("Clean and simple interface"),
            List.of("PostgreSQL backend", "Android SDK"), // PostgreSQL ungrounded
            List.of("Android fitness application"),
            List.of("Stripe payment SDK", "Firebase Auth"), // ungrounded tech dependencies
            List.of(
                "Target platform is strictly Android as stated.",
                "Reminders rely on local device notifications unless backend push is requested."
            ),
            "99.9% crash-free sessions across 10,000 concurrent users", // invented SLA
            "6-8 weeks MVP delivery" // invented timeline
        );

        EditableBrief brief = service.assembleBrief(
            rawText,
            "Android fitness app",
            aiDraft,
            List.of(androidConfirmed, workoutsConfirmed, cleanSimpleUnclear, unverifiedClaim),
            List.of(),
            List.of()
        );

        // Confirmed platform appears under Technical Constraints & Confirmed Requirements, NOT Functional Requirements or Assumptions
        assertTrue(brief.confirmedRequirements().contains("Android platform"));
        assertTrue(brief.technicalConstraints().stream().anyMatch(c -> c.contains("Android platform")));
        assertFalse(brief.technicalConstraints().stream().anyMatch(c -> c.contains("PostgreSQL")));
        assertFalse(brief.functionalRequirements().contains("Android platform"));
        assertTrue(brief.functionalRequirements().contains("Daily workout tracking"));
        assertFalse(brief.assumptionsRequiringConfirmation().stream().anyMatch(a -> a.contains("strictly Android")));
        assertTrue(brief.assumptionsRequiringConfirmation().stream().anyMatch(a -> a.contains("local device notifications")));

        // Invented targetUsers, acceptanceCriteria, timeline, and vendor dependencies forced back to "To be confirmed."
        assertEquals(BriefAssemblyService.TO_BE_CONFIRMED, brief.targetUsers());
        assertEquals(BriefAssemblyService.TO_BE_CONFIRMED, brief.acceptanceCriteria());
        assertEquals(BriefAssemblyService.TO_BE_CONFIRMED, brief.timelineAndMilestones());
        assertEquals(List.of(BriefAssemblyService.TO_BE_CONFIRMED), brief.dependencies());

        // Platform-guessing assumptions suppressed when source has no confirmed platform
        EditableBrief vagueBrief = service.assembleBrief(
            "Build something modern for my business.",
            "Vague request",
            new AiDraftBrief(null, null, null, null, null, null, null, null,
                List.of("The client requires a web-based solution.", "Scope requires discovery."), null, null),
            List.of(),
            List.of(),
            List.of()
        );
        assertFalse(vagueBrief.assumptionsRequiringConfirmation().stream().anyMatch(a -> a.contains("web-based")));
        assertTrue(vagueBrief.assumptionsRequiringConfirmation().stream().anyMatch(a -> a.contains("discovery")));

        // Subjective UI phrase stays qualified, never settled measurable NFR
        assertTrue(brief.nonFunctionalRequirements().stream().anyMatch(n -> n.contains("To be confirmed")));
        // Unverified claim excluded from confirmed requirements & moved to open decisions
        assertFalse(brief.confirmedRequirements().contains("Stripe billing"));
        assertTrue(brief.openDecisions().stream().anyMatch(d -> d.contains("Stripe billing")));
    }

    @Test
    void preservesExplicitDeadlineAndGroundedAudienceWhileKeepingDraftDeliverablesUnconfirmed() {
        String rawText = "E-commerce website for customers to browse products and place orders within 30 days.";
        EditableBrief brief = service.assembleBrief(
            rawText,
            "E-commerce site",
            new AiDraftBrief(
                "E-commerce site",
                "Allow customers to browse and purchase.",
                "Customers browsing clothing products",
                List.of("Browse products"),
                List.of(),
                List.of(),
                List.of("Stripe Gateway Setup"),
                List.of("Payment gateway integration required"),
                List.of(),
                "",
                "Launch within 30 days"
            ),
            List.of(), // no verified items -> triggers fallback deliverables
            List.of(),
            List.of()
        );

        assertTrue(brief.targetUsers().contains("Customers"));
        assertEquals("Launch within 30 days", brief.timelineAndMilestones());
        assertEquals(BriefAssemblyService.TO_BE_CONFIRMED, brief.acceptanceCriteria());

        List<DeliverableItem> fallbackDeliverables = service.buildDeliverablesChecklistFromRequirements(
            new AiDraftBrief(null, null, null, null, null, null, List.of("Portfolio gallery"), null, null, null, null),
            List.of(),
            List.of()
        );
        assertEquals(1, fallbackDeliverables.size());
        assertEquals(BriefAssemblyService.STATUS_TO_BE_CONFIRMED, fallbackDeliverables.get(0).status());
        assertFalse(fallbackDeliverables.get(0).completed());
    }

    @Test
    void classifiesPlatformConstraintsVersusFunctionalRequirementsContainingPlatformName() {
        List<VerifiedRequirement> inputs = List.of(
            confirmed("Android platform", "Android"),
            confirmed("Target platform is Android", "Android"),
            confirmed("Build an Android fitness application", "Android fitness application"),
            confirmed("Users can track daily workouts on Android", "track daily workouts on Android"),
            confirmed("The application must support Android and iOS", "Android and iOS"),
            confirmed("Send workout notifications on Android devices", "workout notifications")
        );

        EditableBrief brief = service.assembleBrief(
            "Mobile fitness app",
            null,
            inputs,
            List.of(),
            List.of()
        );

        assertEquals(6, brief.confirmedRequirements().size());
        assertTrue(brief.technicalConstraints().stream().anyMatch(c -> c.contains("Android platform")));
        assertTrue(brief.technicalConstraints().stream().anyMatch(c -> c.contains("Target platform is Android")));
        assertTrue(brief.technicalConstraints().stream().anyMatch(c -> c.contains("Build an Android fitness application")));
        assertTrue(brief.technicalConstraints().stream().anyMatch(c -> c.contains("The application must support Android and iOS")));
        assertFalse(brief.technicalConstraints().stream().anyMatch(c -> c.contains("track daily workouts on Android")));
        assertFalse(brief.technicalConstraints().stream().anyMatch(c -> c.contains("Send workout notifications on Android")));

        assertTrue(brief.functionalRequirements().contains("Users can track daily workouts on Android"));
        assertTrue(brief.functionalRequirements().contains("Send workout notifications on Android devices"));
        assertFalse(brief.functionalRequirements().contains("Android platform"));
        assertFalse(brief.functionalRequirements().contains("Target platform is Android"));
        assertFalse(brief.functionalRequirements().contains("Build an Android fitness application"));
        assertFalse(brief.functionalRequirements().contains("The application must support Android and iOS"));
    }

    @Test
    void separatesWebsiteDeliverableAndObjectiveFromTechnicalConstraintsAndExcludesVagueModifiersFromDeliverables() {
        String rawText = "Build a modern website quickly.";
        VerifiedRequirement confirmedWebsite = confirmed("Build a website", "Build a modern website");
        VerifiedRequirement unclearModern = new VerifiedRequirement(
            "Website must be modern",
            RequirementClassification.UNCLEAR,
            new SourceEvidence("modern", 8, 14, VerificationStatus.VERIFIED, null),
            "Subjective visual style"
        );
        VerifiedRequirement unclearQuickly = new VerifiedRequirement(
            "Website must be built quickly",
            RequirementClassification.UNCLEAR,
            new SourceEvidence("quickly", 23, 30, VerificationStatus.VERIFIED, null),
            "No measurable deadline"
        );

        AiDraftBrief aiDraft = new AiDraftBrief(
            "Client wants a modern website quickly.",
            "Build a modern website quickly.",
            "To be confirmed.",
            List.of("Build a website"),
            List.of("Website must be modern", "Website must be built quickly"),
            List.of("Website", "Build a website"), // incorrect LLM technical constraints echo
            List.of("Website", "Modern design/style", "Quick delivery"), // mixed LLM deliverables
            List.of(),
            List.of(),
            "To be confirmed.",
            "To be confirmed."
        );

        List<VerifiedRequirement> reqs = List.of(confirmedWebsite, unclearModern, unclearQuickly);
        EditableBrief brief = service.assembleBrief(rawText, "Client wants a website.", aiDraft, reqs, List.of(), List.of());
        List<DeliverableItem> deliverables = service.buildDeliverablesChecklistFromRequirements(aiDraft, reqs, List.of());

        // Test Suite D: Technical Constraints must NOT contain "Build a website" or "Website"
        assertEquals(List.of(BriefAssemblyService.TO_BE_CONFIRMED), brief.technicalConstraints());
        assertEquals(List.of(BriefAssemblyService.TO_BE_CONFIRMED), brief.functionalRequirements());
        assertEquals("Build a website.", brief.projectObjective());

        // Design and timeline remain strictly separated
        assertTrue(brief.timelineAndMilestones().contains("quick delivery"));
        assertTrue(brief.timelineAndMilestones().contains(BriefAssemblyService.TO_BE_CONFIRMED));
        assertFalse(brief.timelineAndMilestones().toLowerCase().contains("modern"));

        assertFalse(brief.nonFunctionalRequirements().stream().anyMatch(n -> n.toLowerCase().contains("quickly")));
        assertTrue(brief.nonFunctionalRequirements().contains("Modern design is unclear."));
        assertTrue(brief.nonFunctionalRequirements().contains("Specific visual standards and references are To be confirmed."));

        // Test Suite B: Deliverables contain Website (Confirmed) ONLY, never Modern design or Quick delivery
        assertEquals(1, deliverables.size());
        assertEquals("Website", deliverables.get(0).title());
        assertEquals(BriefAssemblyService.STATUS_CONFIRMED, deliverables.get(0).status());
        assertFalse(brief.deliverables().stream().anyMatch(d -> d.toLowerCase().contains("modern") || d.toLowerCase().contains("quick")));
    }

    @Test
    void separatesPrimaryDeliverableFromFunctionalRequirementsAndExcludesTargetAudienceEverywhere() {
        // Problem 1 & 2: Mobile app + Students audience + Attendance tracking
        String mobileRaw = "Develop a mobile application for students with attendance tracking.";
        List<VerifiedRequirement> mobileReqs = List.of(
            confirmed("Mobile application", "mobile application"),
            confirmed("Students", "students"),
            confirmed("Attendance tracking", "attendance tracking")
        );
        EditableBrief mobileBrief = service.assembleBrief(mobileRaw, "Student attendance mobile app", null, mobileReqs, List.of(), List.of());
        List<DeliverableItem> mobileDeliverables = service.buildDeliverablesChecklistFromRequirements(null, mobileReqs, List.of());

        assertEquals(1, mobileDeliverables.size());
        assertEquals("Mobile application", mobileDeliverables.get(0).title());
        assertEquals(List.of("Attendance tracking"), mobileDeliverables.get(0).includedFunctionalFeatures());
        assertFalse(mobileDeliverables.stream().anyMatch(d -> d.title().toLowerCase().contains("students")));
        assertEquals("Students", mobileBrief.targetUsers());
        assertEquals(List.of("Attendance tracking"), mobileBrief.functionalRequirements());
        assertFalse(mobileBrief.functionalRequirements().contains("Students"));

        // Problem 3: REST API + Employee record management
        String apiRaw = "Build a REST API for managing employee records.";
        List<VerifiedRequirement> apiReqs = List.of(
            confirmed("REST API", "REST API"),
            confirmed("Managing employee records", "managing employee records")
        );
        EditableBrief apiBrief = service.assembleBrief(apiRaw, "Employee REST API", null, apiReqs, List.of(), List.of());
        List<DeliverableItem> apiDeliverables = service.buildDeliverablesChecklistFromRequirements(null, apiReqs, List.of());

        assertEquals(1, apiDeliverables.size());
        assertEquals("REST API", apiDeliverables.get(0).title());
        assertEquals(List.of("Managing employee records"), apiDeliverables.get(0).includedFunctionalFeatures());
        assertEquals(List.of("Managing employee records"), apiBrief.functionalRequirements());
        assertEquals(List.of(BriefAssemblyService.TO_BE_CONFIRMED), apiBrief.technicalConstraints());
    }

    @Test
    void excludesBusinessContextAndDesignExpectationsFromFunctionalScopeAndDeliverables() {
        String cafeRaw = "hi i want a mobile website for cafe";
        List<VerifiedRequirement> cafeReqs = List.of(
            confirmed("Mobile website", "mobile website"),
            new VerifiedRequirement(
                "Business context: cafe",
                RequirementClassification.CONFIRMED,
                new SourceEvidence("cafe", 30, 34, VerificationStatus.VERIFIED, null),
                "Business domain"
            ),
            new VerifiedRequirement(
                "Mobile-responsive layout",
                RequirementClassification.CONFIRMED,
                new SourceEvidence("mobile", 12, 18, VerificationStatus.VERIFIED, null),
                "Responsive expectation"
            )
        );
        AiDraftBrief cafeDraft = new AiDraftBrief(
            "Client wants a mobile website for a cafe.",
            "Build a mobile website for a cafe.",
            "Cafe owners and customers",
            List.of("Cafe", "Mobile-responsive layout"),
            List.of("Mobile-responsive layout"),
            List.of("Cafe"),
            List.of("Mobile website", "Cafe"),
            List.of(),
            List.of(),
            "To be confirmed.",
            "To be confirmed."
        );
        EditableBrief cafeBrief = service.assembleBrief(cafeRaw, "Mobile website for a cafe", cafeDraft, cafeReqs, List.of(), List.of());
        List<DeliverableItem> cafeDeliverables = service.buildDeliverablesChecklistFromRequirements(cafeDraft, cafeReqs, List.of());

        assertEquals(1, cafeDeliverables.size());
        assertEquals("Mobile website", cafeDeliverables.get(0).title());
        assertTrue(cafeDeliverables.get(0).includedFunctionalFeatures().isEmpty());
        assertEquals(List.of(BriefAssemblyService.TO_BE_CONFIRMED), cafeBrief.functionalRequirements());
        assertEquals("To be confirmed.", cafeBrief.targetUsers());
        assertFalse(cafeBrief.deliverables().stream().anyMatch(d -> d.toLowerCase().contains("cafe") && !d.toLowerCase().contains("mobile website")));
        assertEquals("Build a mobile website for a cafe.", cafeBrief.projectObjective());
    }

    private VerifiedRequirement confirmed(String requirement, String quote) {
        return new VerifiedRequirement(
            requirement,
            RequirementClassification.CONFIRMED,
            new SourceEvidence(quote, 0, quote.length(), VerificationStatus.VERIFIED, null),
            "Explicitly stated"
        );
    }
}
