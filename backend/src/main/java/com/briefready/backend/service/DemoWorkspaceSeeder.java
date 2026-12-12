package com.briefready.backend.service;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.ImpactDimension;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.QuestionPriority;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SemanticCategory;
import com.briefready.backend.domain.SourceEvidence;
import com.briefready.backend.domain.VagueExpressionItem;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.dto.RequirementCounts;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionPayload;
import com.briefready.backend.dto.WorkspaceDtos.RequirementStateItem;
import com.briefready.backend.entity.ClientReviewEntity;
import com.briefready.backend.entity.ProjectEntity;
import com.briefready.backend.entity.ProjectVersionEntity;
import com.briefready.backend.entity.RequirementApprovalEntity;
import com.briefready.backend.entity.ReviewCommentEntity;
import com.briefready.backend.entity.UserEntity;
import com.briefready.backend.repository.ClientReviewRepository;
import com.briefready.backend.repository.ProjectRepository;
import com.briefready.backend.repository.ProjectVersionRepository;
import com.briefready.backend.repository.RequirementApprovalRepository;
import com.briefready.backend.repository.ReviewCommentRepository;
import com.briefready.backend.repository.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Idempotently seeds the restricted Judge Demo account and realistic sandbox sample projects
 * when DEMO_ACCOUNT_ENABLED=true without overwriting real user data.
 */
@Service
public class DemoWorkspaceSeeder {

    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;
    private final ProjectVersionRepository versionRepository;
    private final ClientReviewRepository clientReviewRepository;
    private final RequirementApprovalRepository approvalRepository;
    private final ReviewCommentRepository commentRepository;
    private final PayloadSerializationService serializationService;
    private final PasswordEncoder passwordEncoder;

    private final boolean demoEnabled;
    private final String demoEmail;
    private final String demoPassword;
    private final String demoName;

    public DemoWorkspaceSeeder(
        UserRepository userRepository,
        ProjectRepository projectRepository,
        ProjectVersionRepository versionRepository,
        ClientReviewRepository clientReviewRepository,
        RequirementApprovalRepository approvalRepository,
        ReviewCommentRepository commentRepository,
        PayloadSerializationService serializationService,
        PasswordEncoder passwordEncoder,
        @Value("${app.demo.enabled:true}") boolean demoEnabled,
        @Value("${app.demo.email:judge.demo@briefready.app}") String demoEmail,
        @Value("${app.demo.password:BriefReadyDemo!2026}") String demoPassword,
        @Value("${app.demo.name:Judge Demo Reviewer}") String demoName
    ) {
        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
        this.versionRepository = versionRepository;
        this.clientReviewRepository = clientReviewRepository;
        this.approvalRepository = approvalRepository;
        this.commentRepository = commentRepository;
        this.serializationService = serializationService;
        this.passwordEncoder = passwordEncoder;
        this.demoEnabled = demoEnabled;
        this.demoEmail = demoEmail.trim().toLowerCase(Locale.ROOT);
        this.demoPassword = demoPassword;
        this.demoName = demoName.trim();
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void seedOnStartup() {
        if (!demoEnabled) {
            return;
        }
        ensureDemoAccountSeeded(false);
    }

    @Transactional
    public UserEntity ensureDemoAccountSeeded(boolean forceReset) {
        UserEntity demoUser = userRepository.findByEmailIgnoreCase(demoEmail)
            .orElseGet(() -> {
                UserEntity u = new UserEntity();
                u.setEmail(demoEmail);
                u.setName(demoName);
                u.setPasswordHash(passwordEncoder.encode(demoPassword));
                u.setDemo(true);
                u.setRole("DEMO");
                return userRepository.save(u);
            });

        if (!passwordEncoder.matches(demoPassword, demoUser.getPasswordHash())) {
            demoUser.setPasswordHash(passwordEncoder.encode(demoPassword));
            demoUser = userRepository.save(demoUser);
        }

        List<ProjectEntity> existing = projectRepository.findByOwnerUserIdOrderByUpdatedAtDesc(demoUser.getId());
        if (!forceReset && !existing.isEmpty()) {
            return demoUser;
        }

        if (forceReset && !existing.isEmpty()) {
            projectRepository.deleteAll(existing);
            projectRepository.flush();
        }

        seedClinicShowcase(demoUser);
        seedCafeShowcase(demoUser);
        return demoUser;
    }

    private void seedClinicShowcase(UserEntity demoUser) {
        String rawText = "Hi! We need a modern website built quickly for our neighborhood dental clinic. "
            + "Patients should be able to book appointments online and see our services and team. "
            + "It needs to be mobile-friendly and easy to use. Let me know what you need from us!";

        ProjectEntity project = new ProjectEntity();
        project.setOwnerUserId(demoUser.getId());
        project.setTitle("Neighborhood Dental Clinic Booking Portal");
        project.setClientName("SmileCare Dental Studio");
        project.setDescription("Patient-facing clinic showcase and online appointment booking web portal.");
        project.setStatus("ACTIVE");
        project.setProjectType(ProjectType.WEBSITE_WEB_APP.name());
        project.setCurrentVersionNumber(2);
        project.setDemoSeed(true);
        project = projectRepository.save(project);

        ProjectVersionPayload v1Payload = buildClinicPayload(rawText, false);
        String v1Json = serializationService.serialize(v1Payload);
        ProjectVersionEntity v1 = new ProjectVersionEntity();
        v1.setProjectId(project.getId());
        v1.setVersionNumber(1);
        v1.setRawClientRequest(rawText);
        v1.setProjectType(ProjectType.WEBSITE_WEB_APP.name());
        v1.setResolvedProjectType("Website / Web Application");
        v1.setAnalysisPayloadJson(v1Json);
        v1.setContentHash(serializationService.sha256Hex(v1Json));
        v1.setChangeSummary("Initial AI extraction & Source Integrity Gate verification");
        v1.setCreatedByUserId(demoUser.getId());
        versionRepository.save(v1);

        ProjectVersionPayload v2Payload = buildClinicPayload(rawText, true);
        String v2Json = serializationService.serialize(v2Payload);
        ProjectVersionEntity v2 = new ProjectVersionEntity();
        v2.setProjectId(project.getId());
        v2.setVersionNumber(2);
        v2.setRawClientRequest(rawText);
        v2.setProjectType(ProjectType.WEBSITE_WEB_APP.name());
        v2.setResolvedProjectType("Website / Web Application");
        v2.setAnalysisPayloadJson(v2Json);
        v2.setContentHash(serializationService.sha256Hex(v2Json));
        v2.setChangeSummary("Refined brief acceptance criteria and prioritised timeline questions");
        v2.setCreatedByUserId(demoUser.getId());
        v2 = versionRepository.save(v2);

        ClientReviewEntity review = new ClientReviewEntity();
        review.setProjectId(project.getId());
        review.setProjectVersionId(v2.getId());
        // Deterministic demo token hash for non-public preview showcase; owners can mint fresh 256-bit links anytime
        review.setTokenHash(serializationService.sha256Hex("briefready-demo-dental-showcase-v2"));
        review.setLabel("Round 1 Client Scope Sign-off");
        review.setAllowComments(true);
        review.setAllowRequirementDecisions(true);
        review.setAllowQuestionAnswers(true);
        review.setExpiresAt(Instant.now().plus(30, ChronoUnit.DAYS));
        review = clientReviewRepository.save(review);

        RequirementApprovalEntity approved = new RequirementApprovalEntity();
        approved.setClientReviewId(review.getId());
        approved.setProjectVersionId(v2.getId());
        approved.setRequirementKey("req-0");
        approved.setRequirementText("Online appointment booking for clinic patients");
        approved.setStatus("APPROVED");
        approved.setDecisionNote("Confirmed — please sync morning/afternoon clinic hours cleanly.");
        approved.setActorName("Dr. Meera Nair (Client)");
        approvalRepository.save(approved);

        RequirementApprovalEntity changesReq = new RequirementApprovalEntity();
        changesReq.setClientReviewId(review.getId());
        changesReq.setProjectVersionId(v2.getId());
        changesReq.setRequirementKey("req-2");
        changesReq.setRequirementText("Modern and easy-to-use visual experience");
        changesReq.setStatus("CHANGES_REQUESTED");
        changesReq.setDecisionNote("We will share our clinic logo palette and 2 reference clinics tomorrow.");
        changesReq.setActorName("Dr. Meera Nair (Client)");
        approvalRepository.save(changesReq);

        ReviewCommentEntity comment = new ReviewCommentEntity();
        comment.setClientReviewId(review.getId());
        comment.setProjectVersionId(v2.getId());
        comment.setRequirementKey("req-0");
        comment.setAuthorType("CLIENT");
        comment.setAuthorName("Dr. Meera Nair");
        comment.setBody("Booking flow should let patients pick a dentist or first available slot.");
        commentRepository.save(comment);
    }

    private void seedCafeShowcase(UserEntity demoUser) {
        String rawText = "hi i want a mobile website for cafe";
        ProjectEntity project = new ProjectEntity();
        project.setOwnerUserId(demoUser.getId());
        project.setTitle("Cafe Mobile Website & Menu Discovery");
        project.setClientName("Artisan Roast Cafe");
        project.setDescription("Demonstrates Round 2 UX-01 semantic isolation (business context separated from functional scope).");
        project.setStatus("DRAFT");
        project.setProjectType(ProjectType.WEBSITE_WEB_APP.name());
        project.setCurrentVersionNumber(1);
        project.setDemoSeed(true);
        project = projectRepository.save(project);

        ProjectVersionPayload payload = new ProjectVersionPayload(
            rawText,
            ProjectType.AUTO_DETECT,
            "Website / Web Application",
            "HIGH",
            "Resolved as Website / Web Application because the request specifies a website optimised for mobile screens rather than a native Android/iOS mobile application.",
            "The client requests a mobile-optimised website for a cafe; specific pages, menu features, and target timeline remain To be confirmed.",
            List.of(
                new RequirementStateItem(
                    "Build a mobile-optimised website for a cafe",
                    RequirementClassification.CONFIRMED,
                    new SourceEvidence("mobile website for cafe", 12, 35, VerificationStatus.VERIFIED, null),
                    "Core web deliverable confirmed verbatim in client message.",
                    SemanticCategory.PRIMARY_PROJECT_DELIVERABLE,
                    false,
                    true,
                    "mobile website for cafe"
                ),
                new RequirementStateItem(
                    "Responsive layout suited to mobile phone screens",
                    RequirementClassification.UNCLEAR,
                    new SourceEvidence("mobile website", 12, 26, VerificationStatus.VERIFIED, null),
                    "Target breakpoints and mobile UX standards need measurable acceptance criteria.",
                    SemanticCategory.TECHNICAL_CONSTRAINT,
                    false,
                    false,
                    "mobile website"
                )
            ),
            new RequirementCounts(1, 1, 0, 2, 0, 0),
            List.of(new VagueExpressionItem("mobile website", "Lacks page scope, menu display vs online ordering clarity.", "Ask which cafe pages and actions are required.")),
            List.of(
                new MissingChecklistItem("web-pages", "Required pages & core user actions", "Client has not specified whether menu display, hours, location, or online ordering is needed.", "Drives overall project scope and delivery effort.", "Cafe website scope", com.briefready.backend.domain.DecisionCategory.IMPORTANT_IMPLEMENTATION_DECISION, "To be confirmed.", List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT))
            ),
            List.of(
                new PrioritisedQuestion("q-1", "Which core pages, menu display features, or ordering actions should be included in the cafe website?", QuestionPriority.HIGH, "Determines static showcase vs dynamic ordering architecture.", "Blocks accurate effort and milestone planning.", "Cafe website scope", List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.TECHNICAL_ARCHITECTURE)),
                new PrioritisedQuestion("q-2", "What is your target launch timeline and branding asset readiness?", QuestionPriority.MEDIUM, "Shapes sprint planning and content handoff.", "May delay launch if copy/photos are unavailable.", "Delivery & content", List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.DEVELOPMENT_EFFORT))
            ),
            new EditableBrief(
                "Business context: Cafe. The client has requested a mobile website; domain identity is preserved as context while functional scope stays To be confirmed.",
                "Launch a mobile-friendly web presence tailored to the cafe.",
                "To be confirmed.",
                List.of("Build a mobile-optimised website for a cafe"),
                List.of("Responsive layout suited to mobile phone screens (Target breakpoints and mobile UX standards need clarification.)"),
                List.of("Required pages & core user actions"),
                List.of("To be confirmed."),
                List.of("To be confirmed."),
                List.of("Mobile-responsive web presentation"),
                List.of("Build a mobile-optimised website for a cafe (Confirmed)"),
                List.of("To be confirmed."),
                List.of("[HIGH] Which core pages, menu display features, or ordering actions should be included in the cafe website?", "[MEDIUM] What is your target launch timeline and branding asset readiness?"),
                List.of("Business domain ('Cafe') is recorded as context only; online ordering or table reservations are NOT assumed without confirmation."),
                "To be confirmed.",
                List.of("Required pages & core user actions — To be confirmed."),
                "To be confirmed."
            ),
            List.of(
                new DeliverableItem("del-1", "Mobile-Responsive Cafe Website", "Core web deliverable confirmed verbatim.", "Build a mobile-optimised website for a cafe", "Confirmed", "Clarify required pages and menu features.", false, List.of())
            ),
            "Human review required: Lexical evidence verification confirms exact quotation presence, not semantic interpretation.",
            Map.of(),
            Map.of()
        );

        String json = serializationService.serialize(payload);
        ProjectVersionEntity v1 = new ProjectVersionEntity();
        v1.setProjectId(project.getId());
        v1.setVersionNumber(1);
        v1.setRawClientRequest(rawText);
        v1.setProjectType(ProjectType.AUTO_DETECT.name());
        v1.setResolvedProjectType("Website / Web Application");
        v1.setAnalysisPayloadJson(json);
        v1.setContentHash(serializationService.sha256Hex(json));
        v1.setChangeSummary("Seeded UX-01 verification example");
        v1.setCreatedByUserId(demoUser.getId());
        versionRepository.save(v1);
    }

    private ProjectVersionPayload buildClinicPayload(String rawText, boolean refined) {
        List<RequirementStateItem> requirements = List.of(
            new RequirementStateItem(
                "Online appointment booking for clinic patients",
                RequirementClassification.CONFIRMED,
                new SourceEvidence("book appointments online", 96, 120, VerificationStatus.VERIFIED, null),
                "Explicit booking workflow stated in request.",
                SemanticCategory.FUNCTIONAL_REQUIREMENT,
                false,
                true,
                "book appointments online"
            ),
            new RequirementStateItem(
                "Public services catalog and clinic team showcase pages",
                RequirementClassification.CONFIRMED,
                new SourceEvidence("see our services and team", 125, 151, VerificationStatus.VERIFIED, null),
                "Explicitly mentions services and team pages.",
                SemanticCategory.FUNCTIONAL_REQUIREMENT,
                false,
                true,
                "see our services and team"
            ),
            new RequirementStateItem(
                "Modern and easy-to-use visual experience",
                RequirementClassification.UNCLEAR,
                new SourceEvidence("modern website", 16, 30, VerificationStatus.POSITION_CORRECTED, "Canonical position recalculated against preserved client text."),
                "\"Modern\" and \"easy to use\" lack objective visual/UX benchmarks.",
                SemanticCategory.DESIGN_REQUIREMENT,
                false,
                false,
                "modern website"
            )
        );

        return new ProjectVersionPayload(
            rawText,
            ProjectType.WEBSITE_WEB_APP,
            "Website / Web Application",
            "EXPLICIT",
            "Explicitly selected Website / Web Application; verified booking and clinic showcase wording.",
            "Neighborhood dental clinic website supporting patient online appointment booking, services overview, and team profiles.",
            requirements,
            new RequirementCounts(2, 1, 0, 3, 1, 0),
            List.of(
                new VagueExpressionItem("modern", "Subjective visual standard.", "Request 2-3 visual references or brand guidelines."),
                new VagueExpressionItem("quickly", "No target launch date or milestone specified.", "Confirm exact launch date and phase deadlines.")
            ),
            List.of(
                new MissingChecklistItem("web-hosting", "Hosting, domain, and deployment environment", "Hosting provider and DNS ownership are unspecified.", "Affects deployment handoff and SSL setup.", "Deployment & hosting", com.briefready.backend.domain.DecisionCategory.OPTIONAL_SCOPE_DECISION, "To be confirmed.", List.of(ImpactDimension.DELIVERY_TIMELINE))
            ),
            List.of(
                new PrioritisedQuestion("q-1", "Does online appointment booking require real-time staff calendar sync and patient email/SMS reminders?", QuestionPriority.HIGH, "Determines database, scheduling engine, and notification integrations.", "Blocks backend schema and external API integration.", "Online appointment booking", List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE)),
                new PrioritisedQuestion("q-2", "What is your target launch date for the dental clinic website?", QuestionPriority.MEDIUM, "Sets implementation milestones given the 'quickly' request.", "Risks missed expectations around turnaround speed.", "Timeline expectation", List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.DEVELOPMENT_EFFORT))
            ),
            new EditableBrief(
                "Neighborhood dental clinic web portal enabling patients to browse services, meet the team, and schedule appointments online.",
                "Increase clinic patient bookings through an accessible, mobile-friendly booking website.",
                "Clinic patients (Explicitly stated); Clinic staff/administrators (To be confirmed).",
                List.of("Online appointment booking for clinic patients", "Public services catalog and clinic team showcase pages"),
                List.of("Modern and easy-to-use visual experience"),
                List.of("Hosting, domain, and deployment environment"),
                List.of("Online appointment booking", "Services & team information pages"),
                List.of("Mobile-responsive layout across phones and desktops"),
                List.of("To be confirmed."),
                List.of("Patient Booking Website (Confirmed)", "Services & Team Pages (Confirmed)"),
                List.of("Clinic branding copy, dentist photos, and operating hours from client"),
                List.of("[HIGH] Does online appointment booking require real-time staff calendar sync and reminders?", "[MEDIUM] What is your target launch date for the dental clinic website?"),
                List.of("Assume clinic website remains public unless staff login portal is requested."),
                refined ? "Mobile Lighthouse responsive check >= 90 and verified end-to-end booking submission." : "To be confirmed.",
                List.of("Calendar sync integration — To be confirmed.", "Hosting & domain ownership — To be confirmed."),
                refined ? "Target Phase 1 MVP review in 2 weeks (pending client content delivery)." : "To be confirmed."
            ),
            List.of(
                new DeliverableItem("del-1", "Clinic Website & Team Showcase", "Responsive clinic pages with services and staff bios.", "see our services and team", "Confirmed", "Obtain clinic branding assets & photos.", true, List.of("Public services catalog and clinic team showcase pages")),
                new DeliverableItem("del-2", "Online Patient Appointment Booking", "Patient appointment request and slot confirmation workflow.", "book appointments online", "Confirmed", "Confirm calendar sync and email/SMS rules.", false, List.of("Online appointment booking for clinic patients"))
            ),
            "Human review required: Lexical evidence verification confirms exact quotation presence, not semantic interpretation.",
            refined ? Map.of("acceptanceCriteria", true, "timelineAndMilestones", true) : Map.of(),
            Map.of()
        );
    }
}
