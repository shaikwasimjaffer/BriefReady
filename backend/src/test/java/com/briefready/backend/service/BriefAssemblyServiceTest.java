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

    private VerifiedRequirement confirmed(String requirement, String quote) {
        return new VerifiedRequirement(
            requirement,
            RequirementClassification.CONFIRMED,
            new SourceEvidence(quote, 0, quote.length(), VerificationStatus.VERIFIED, null),
            "Explicitly stated"
        );
    }
}
