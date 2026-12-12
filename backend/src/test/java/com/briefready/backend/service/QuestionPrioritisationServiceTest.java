package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.briefready.backend.domain.DecisionCategory;
import com.briefready.backend.domain.ImpactDimension;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.QuestionPriority;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SourceEvidence;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.AiExtractionResult.AiCandidateQuestion;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class QuestionPrioritisationServiceTest {

    private QuestionPrioritisationService service;

    @BeforeEach
    void setUp() {
        service = new QuestionPrioritisationService();
    }

    @Test
    void ranksDecisionsAcrossHighMediumAndLowUsingDimensionsAndCategory() {
        // HIGH: core architectural/security + multi-dimension scope
        assertEquals(
            QuestionPriority.HIGH,
            service.determinePriority(
                "Do users need accounts and cross-device cloud sync?",
                "User authentication and data storage",
                List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE),
                DecisionCategory.CONDITIONAL_DECISION
            )
        );

        assertEquals(
            QuestionPriority.HIGH,
            service.determinePriority(
                "Which core screens and primary user workflows should be built?",
                "Core screens and primary user workflow",
                List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT),
                DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION
            )
        );

        // MEDIUM: important behavioural triggers / implementation details
        assertEquals(
            QuestionPriority.MEDIUM,
            service.determinePriority(
                "When should notifications trigger and how should quiet hours work?",
                "Notification scheduling, triggers, and device permissions",
                List.of(ImpactDimension.ACCEPTANCE_CRITERIA, ImpactDimension.DEVELOPMENT_EFFORT),
                DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION
            )
        );

        assertNotEquals(
            QuestionPriority.HIGH,
            service.determinePriority(
                "What is your target launch deadline?",
                "Project timeline",
                List.of(ImpactDimension.DELIVERY_TIMELINE),
                DecisionCategory.CONDITIONAL_DECISION
            )
        );

        assertEquals(
            QuestionPriority.MEDIUM,
            service.determinePriority(
                "What error-handling standards, logging depth, or latency SLAs apply under concurrent load?",
                "Operational reliability",
                List.of(ImpactDimension.DEVELOPMENT_EFFORT, ImpactDimension.ACCEPTANCE_CRITERIA),
                DecisionCategory.CONDITIONAL_DECISION
            )
        );

        // LOW: visual preferences, optional scope, standalone budget, deferrable minor choices
        assertEquals(
            QuestionPriority.LOW,
            service.determinePriority(
                "What visual preferences clarify a clean and simple interface?",
                "Clean and simple interface",
                List.of(ImpactDimension.ACCEPTANCE_CRITERIA),
                DecisionCategory.CONDITIONAL_DECISION
            )
        );

        assertEquals(
            QuestionPriority.LOW,
            service.determinePriority(
                "Should access also work offline?",
                "Offline availability",
                List.of(ImpactDimension.DEVELOPMENT_EFFORT),
                DecisionCategory.OPTIONAL_SCOPE_DECISION
            )
        );

        assertEquals(
            QuestionPriority.LOW,
            service.determinePriority(
                "Do you have a target budget range?",
                "Project budget",
                List.of(ImpactDimension.DEVELOPMENT_EFFORT),
                DecisionCategory.CONDITIONAL_DECISION
            )
        );

        // Dimension-driven LOW without relying solely on visual keywords
        assertEquals(
            QuestionPriority.LOW,
            service.determinePriority(
                "Which date formatting format would you prefer in CSV exports?",
                "Export formatting refinement",
                List.of(ImpactDimension.ACCEPTANCE_CRITERIA),
                DecisionCategory.OPTIONAL_SCOPE_DECISION
            )
        );
    }

    @Test
    void reachesAllThreePrioritiesInNormalPipelineDeduplicatesOrdersAndRespectsCap() {
        VerifiedRequirement confirmedAndroid = new VerifiedRequirement(
            "Android fitness application",
            RequirementClassification.CONFIRMED,
            new SourceEvidence("Android fitness application", 0, 27, VerificationStatus.VERIFIED, null),
            "Explicitly stated"
        );
        VerifiedRequirement unclearUi = new VerifiedRequirement(
            "Clean and simple interface",
            RequirementClassification.UNCLEAR,
            new SourceEvidence("clean and simple interface", 35, 61, VerificationStatus.VERIFIED, null),
            "Subjective UI preference"
        );
        VerifiedRequirement missingBudget = new VerifiedRequirement(
            "Project budget",
            RequirementClassification.MISSING,
            new SourceEvidence(null, null, null, VerificationStatus.NOT_APPLICABLE, null),
            "No budget stated"
        );

        List<MissingChecklistItem> checklist = List.of(
            new MissingChecklistItem(
                "mobile-screens",
                "Core screens and primary user workflow",
                "Screens unspecified.",
                "Defines core UI scope.",
                "Core app workflows",
                DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
                "To be confirmed.",
                List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT)
            ),
            new MissingChecklistItem(
                "mobile-auth-storage",
                "User accounts, authentication, and data storage",
                "Storage model unspecified.",
                "Shapes backend vs local storage.",
                "User accounts & storage",
                DecisionCategory.CONDITIONAL_DECISION,
                "To be confirmed.",
                List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE)
            ),
            new MissingChecklistItem(
                "mobile-notifications",
                "Notification scheduling, triggers, and device permissions",
                "Timing open.",
                "Shapes reminder behavior.",
                "Notification behaviour",
                DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION,
                "To be confirmed.",
                List.of(ImpactDimension.ACCEPTANCE_CRITERIA, ImpactDimension.DEVELOPMENT_EFFORT)
            ),
            new MissingChecklistItem(
                "mobile-offline",
                "Offline availability",
                "Optional.",
                "Affects effort only if needed.",
                "Offline capability",
                DecisionCategory.OPTIONAL_SCOPE_DECISION,
                "To be confirmed.",
                List.of(ImpactDimension.DEVELOPMENT_EFFORT)
            ),
            new MissingChecklistItem(
                "mobile-store",
                "Google Play publishing",
                "Optional.",
                "Clarifies release responsibility.",
                "App distribution",
                DecisionCategory.OPTIONAL_SCOPE_DECISION,
                "To be confirmed.",
                List.of(ImpactDimension.DELIVERY_TIMELINE)
            )
        );

        List<AiCandidateQuestion> aiCandidates = List.of(
            new AiCandidateQuestion(
                "Which mobile platform (Android or iOS) do you want?",
                "Needed for tech stack",
                "Blocks stack choice",
                "Android fitness application",
                List.of(ImpactDimension.TECHNICAL_ARCHITECTURE)
            ),
            new AiCandidateQuestion(
                "What target budget range is allocated for the app?",
                "Helps scope sizing",
                "Unclear budget boundaries",
                "Project budget",
                List.of(ImpactDimension.DEVELOPMENT_EFFORT)
            )
        );

        List<PrioritisedQuestion> questions = service.prioritise(
            List.of(confirmedAndroid, unclearUi, missingBudget),
            checklist,
            aiCandidates
        );

        assertTrue(questions.size() <= QuestionPrioritisationService.MAX_QUESTIONS);
        assertFalse(questions.stream().anyMatch(q -> q.question().contains("Android or iOS")));
        assertEquals(1, questions.stream().filter(q -> q.question().toLowerCase().contains("budget")).count());
        assertTrue(questions.stream().anyMatch(q -> q.priority() == QuestionPriority.HIGH));
        assertTrue(questions.stream().anyMatch(q -> q.priority() == QuestionPriority.MEDIUM));
        assertTrue(questions.stream().anyMatch(q -> q.priority() == QuestionPriority.LOW));

        // Verify deterministic ordering: HIGH questions before MEDIUM before LOW
        int lastRank = -1;
        for (PrioritisedQuestion q : questions) {
            int rank = switch (q.priority()) {
                case HIGH -> 0;
                case MEDIUM -> 1;
                case LOW -> 2;
            };
            assertTrue(rank >= lastRank);
            lastRank = rank;
        }
    }

    @Test
    void retainsAllHighBlockingQuestionsWithinEightItemCapAndDeduplicatesPaymentAndEmail() {
        List<AiCandidateQuestion> manyHighsAndLow = List.of(
            new AiCandidateQuestion("Which payment gateway should process online checkout?", "Security", "Blocks payments", "Checkout", List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE)),
            new AiCandidateQuestion("Which payment gateway and currencies are expected?", "Duplicate payment", "Blocks payments", "Payments", List.of(ImpactDimension.TECHNICAL_ARCHITECTURE)),
            new AiCandidateQuestion("Which email provider or SMTP service should send order emails?", "Delivery", "Blocks notifications", "Emails", List.of(ImpactDimension.TECHNICAL_ARCHITECTURE)),
            new AiCandidateQuestion("Which authentication scheme protects user accounts and admins?", "Security", "Blocks auth", "Accounts", List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE)),
            new AiCandidateQuestion("What database engine and schema store domain entities?", "Storage", "Blocks DB", "Database", List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE)),
            new AiCandidateQuestion("Who are the API consumers and expected endpoint contracts?", "Contracts", "Blocks API", "Endpoints", List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.TECHNICAL_ARCHITECTURE)),
            new AiCandidateQuestion("What role-based permission boundaries exist between users and admins?", "Auth", "Blocks RBAC", "Roles", List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE)),
            new AiCandidateQuestion("What color palette or visual branding style do you prefer?", "UI", "Non-blocking", "Visual branding", List.of(ImpactDimension.ACCEPTANCE_CRITERIA))
        );

        List<PrioritisedQuestion> questions = service.prioritise(List.of(), List.of(), manyHighsAndLow);

        assertTrue(questions.size() <= QuestionPrioritisationService.MAX_QUESTIONS);
        assertEquals(1, questions.stream().filter(q -> q.question().toLowerCase().contains("payment")).count());
        long highCount = questions.stream().filter(q -> q.priority() == QuestionPriority.HIGH).count();
        assertTrue(highCount >= 5, "Important HIGH architectural questions must not be dropped prematurely");
    }

    @Test
    void deduplicatesQuickTimelineAndFeatureOverlapWhilePreservingHostingVsTechStack() {
        VerifiedRequirement vagueQuick = new VerifiedRequirement(
            "Website must be built quickly",
            RequirementClassification.UNCLEAR,
            new SourceEvidence("quickly", 23, 30, VerificationStatus.VERIFIED, null),
            "No concrete deadline"
        );
        VerifiedRequirement missingAudience = new VerifiedRequirement(
            "Target users must be defined",
            RequirementClassification.MISSING,
            new SourceEvidence(null, null, null, VerificationStatus.NOT_APPLICABLE, null),
            "Target users omitted"
        );

        List<AiCandidateQuestion> aiCandidates = List.of(
            new AiCandidateQuestion("What is the exact target delivery date or timeline?", "Schedule", "Delays planning", "quickly", List.of(ImpactDimension.DELIVERY_TIMELINE)),
            new AiCandidateQuestion("What measurable criteria define quick delivery?", "Duplicate quick speed", "Schedule unclear", "quickly", List.of(ImpactDimension.DELIVERY_TIMELINE)),
            new AiCandidateQuestion("What features should be included on the website?", "Scope", "Unknown effort", "Core features", List.of(ImpactDimension.PROJECT_SCOPE)),
            new AiCandidateQuestion("What functionality should the website have and what should users be able to do?", "Overlapping features", "Unknown scope", "Core features", List.of(ImpactDimension.PROJECT_SCOPE)),
            new AiCandidateQuestion("Do you have a preferred hosting provider?", "Deployment", "Unknown DNS", "Hosting", List.of(ImpactDimension.DELIVERY_TIMELINE)),
            new AiCandidateQuestion("Are there any required programming languages or technology stack frameworks?", "Architecture", "Stack open", "Tech stack", List.of(ImpactDimension.TECHNICAL_ARCHITECTURE))
        );

        List<PrioritisedQuestion> questions = service.prioritise(
            List.of(vagueQuick, missingAudience),
            List.of(),
            aiCandidates
        );

        // Delivery timeline + quickly duplicates consolidated to 1
        assertEquals(1, questions.stream().filter(q -> {
            String lower = q.question().toLowerCase();
            return lower.contains("timeline") || lower.contains("delivery date") || lower.contains("quick");
        }).count());

        // Overlapping feature/functionality questions consolidated to 1
        assertEquals(1, questions.stream().filter(q -> {
            String lower = q.question().toLowerCase();
            return lower.contains("features") || lower.contains("functionality") || lower.contains("able to do");
        }).count());

        // Hosting vs Tech Stack stay preserved as distinct questions
        assertTrue(questions.stream().anyMatch(q -> q.question().toLowerCase().contains("hosting")));
        assertTrue(questions.stream().anyMatch(q -> q.question().toLowerCase().contains("technology stack") || q.question().toLowerCase().contains("framework")));

        // Target users covered naturally without broken phrasing or LOW burying
        PrioritisedQuestion audienceQuestion = questions.stream()
            .filter(q -> q.question().toLowerCase().contains("audience"))
            .findFirst()
            .orElseThrow();
        assertFalse(audienceQuestion.question().contains("Target users must be defined"));
        assertNotEquals(QuestionPriority.LOW, audienceQuestion.priority());
    }

    @Test
    void splitsCompoundTimelineAndDesignQuestionAndTreatsBasicWebsiteAuthAsConditional() {
        List<MissingChecklistItem> basicWebsiteChecklist = new MissingInformationChecklistService().evaluate(
            "Build a modern website quickly.",
            com.briefready.backend.domain.ProjectType.WEBSITE_WEB_APP,
            List.of(new VerifiedRequirement(
                "Build a website",
                RequirementClassification.CONFIRMED,
                new SourceEvidence("website", 15, 22, VerificationStatus.VERIFIED, null),
                "Confirmed product"
            ))
        );

        // Compound question combining unrelated timeline and design decisions
        List<AiCandidateQuestion> aiCandidates = List.of(
            new AiCandidateQuestion(
                "What is your target delivery date, and what specific visual style or design preferences do you have in mind for the website?",
                "Clarifies schedule and visual expectations",
                "Unclear schedule and design",
                "modern and quickly",
                List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.ACCEPTANCE_CRITERIA)
            )
        );

        List<PrioritisedQuestion> questions = service.prioritise(List.of(), basicWebsiteChecklist, aiCandidates);

        // Split cleanly into distinct timeline and design questions (no fused single compound question)
        assertFalse(questions.stream().anyMatch(q ->
            q.question().toLowerCase().contains("delivery date") && q.question().toLowerCase().contains("visual")));
        assertTrue(questions.stream().anyMatch(q ->
            q.question().toLowerCase().contains("delivery date") && q.question().toLowerCase().contains("milestones")));
        assertTrue(questions.stream().anyMatch(q ->
            q.question().toLowerCase().contains("visual references") && q.question().toLowerCase().contains("modern design")));

        // Conditional website authentication must NOT be marked HIGH priority for a basic public site
        PrioritisedQuestion authQuestion = questions.stream()
            .filter(q -> q.question().toLowerCase().contains("accounts") || q.question().toLowerCase().contains("strictly public"))
            .findFirst()
            .orElseThrow();
        assertNotEquals(QuestionPriority.HIGH, authQuestion.priority());

        // Content ownership question present without assuming database/CMS
        assertTrue(questions.stream().anyMatch(q -> q.question().toLowerCase().contains("copy, images, and branding assets")));
        assertFalse(questions.stream().anyMatch(q -> q.question().toLowerCase().contains("database storage or a content management system")));
    }

    @Test
    void avoidsLowRankingForQuickOrUrgentTimelineClarifications() {
        assertNotEquals(
            QuestionPriority.LOW,
            service.determinePriority(
                "What is the target quick turnaround schedule for launch?",
                "Quick turnaround",
                List.of(ImpactDimension.DELIVERY_TIMELINE),
                DecisionCategory.CONDITIONAL_DECISION
            )
        );
        assertEquals(
            CanonicalDecisionTopic.TIMELINE_DELIVERY,
            CanonicalDecisionTopic.classify("Fast turnaround delivery expectation")
        );
    }
}
