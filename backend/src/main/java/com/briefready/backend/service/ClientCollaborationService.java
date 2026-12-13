package com.briefready.backend.service;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.dto.CollaborationDtos.ClientReviewSummaryDto;
import com.briefready.backend.dto.CollaborationDtos.CreateClientReviewRequest;
import com.briefready.backend.dto.CollaborationDtos.CreatedClientReviewResponse;
import com.briefready.backend.dto.CollaborationDtos.DeveloperReviewDashboardResponse;
import com.briefready.backend.dto.CollaborationDtos.DeveloperReviewDetailResponse;
import com.briefready.backend.dto.CollaborationDtos.PublicReviewSnapshotResponse;
import com.briefready.backend.dto.CollaborationDtos.QuestionAnswerRequest;
import com.briefready.backend.dto.CollaborationDtos.RequirementDecisionRequest;
import com.briefready.backend.dto.CollaborationDtos.ReviewCommentDto;
import com.briefready.backend.dto.CollaborationDtos.ReviewCommentRequest;
import com.briefready.backend.dto.CollaborationDtos.ReviewDeliverableSummary;
import com.briefready.backend.dto.CollaborationDtos.ReviewQuestionItem;
import com.briefready.backend.dto.CollaborationDtos.ReviewRequirementItem;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionPayload;
import com.briefready.backend.dto.WorkspaceDtos.RequirementStateItem;
import com.briefready.backend.entity.ClarificationResponseEntity;
import com.briefready.backend.entity.ClientReviewEntity;
import com.briefready.backend.entity.ProjectEntity;
import com.briefready.backend.entity.ProjectVersionEntity;
import com.briefready.backend.entity.RequirementApprovalEntity;
import com.briefready.backend.entity.ReviewCommentEntity;
import com.briefready.backend.exception.AiAnalysisException;
import com.briefready.backend.repository.ClarificationResponseRepository;
import com.briefready.backend.repository.ClientReviewRepository;
import com.briefready.backend.repository.ProjectRepository;
import com.briefready.backend.repository.ProjectVersionRepository;
import com.briefready.backend.repository.RequirementApprovalRepository;
import com.briefready.backend.repository.ReviewCommentRepository;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ClientCollaborationService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Set<String> ALLOWED_APPROVAL_STATUSES = Set.of(
        "PENDING_REVIEW",
        "APPROVED",
        "CHANGES_REQUESTED",
        "REJECTED"
    );

    private final ProjectWorkspaceService workspaceService;
    private final ProjectRepository projectRepository;
    private final ProjectVersionRepository versionRepository;
    private final ClientReviewRepository reviewRepository;
    private final RequirementApprovalRepository approvalRepository;
    private final ClarificationResponseRepository answerRepository;
    private final ReviewCommentRepository commentRepository;
    private final PayloadSerializationService serializationService;

    public ClientCollaborationService(
        ProjectWorkspaceService workspaceService,
        ProjectRepository projectRepository,
        ProjectVersionRepository versionRepository,
        ClientReviewRepository reviewRepository,
        RequirementApprovalRepository approvalRepository,
        ClarificationResponseRepository answerRepository,
        ReviewCommentRepository commentRepository,
        PayloadSerializationService serializationService
    ) {
        this.workspaceService = workspaceService;
        this.projectRepository = projectRepository;
        this.versionRepository = versionRepository;
        this.reviewRepository = reviewRepository;
        this.approvalRepository = approvalRepository;
        this.answerRepository = answerRepository;
        this.commentRepository = commentRepository;
        this.serializationService = serializationService;
    }

    public CreatedClientReviewResponse createReviewLink(
        UUID ownerUserId,
        UUID projectId,
        CreateClientReviewRequest request
    ) {
        ProjectEntity project = workspaceService.requireOwnedProject(ownerUserId, projectId);
        int targetVersionNumber = request.projectVersionNumber() != null
            ? request.projectVersionNumber()
            : project.getCurrentVersionNumber();
        ProjectVersionEntity version = versionRepository.findByProjectIdAndVersionNumber(project.getId(), targetVersionNumber)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Target project version was not found."));

        byte[] tokenBytes = new byte[32];
        SECURE_RANDOM.nextBytes(tokenBytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        String tokenHash = serializationService.sha256Hex(rawToken);

        ClientReviewEntity entity = new ClientReviewEntity();
        entity.setProjectId(project.getId());
        entity.setProjectVersionId(version.getId());
        entity.setTokenHash(tokenHash);
        entity.setLabel(
            request.label() != null && !request.label().isBlank()
                ? request.label().trim()
                : "Client Review (v" + version.getVersionNumber() + ")"
        );
        entity.setAllowComments(request.allowComments());
        entity.setAllowRequirementDecisions(request.allowRequirementDecisions());
        entity.setAllowQuestionAnswers(request.allowQuestionAnswers());
        entity.setShowInternalNotes(request.showInternalNotes());
        int expiryDays = request.expiresInDays() != null ? request.expiresInDays() : 14;
        entity.setExpiresAt(Instant.now().plus(expiryDays, ChronoUnit.DAYS));
        entity = reviewRepository.save(entity);

        ClientReviewSummaryDto summary = toSummary(entity, project, version);
        return new CreatedClientReviewResponse(summary, rawToken, "/review/" + rawToken);
    }

    public DeveloperReviewDashboardResponse getDashboard(UUID ownerUserId) {
        List<ProjectEntity> ownedProjects = projectRepository.findByOwnerUserIdOrderByUpdatedAtDesc(ownerUserId);
        if (ownedProjects.isEmpty()) {
            return new DeveloperReviewDashboardResponse(0, 0, 0, 0, 0, 0, 0, 0, List.of());
        }
        Map<UUID, ProjectEntity> projectsById = new LinkedHashMap<>();
        List<UUID> projectIds = new ArrayList<>();
        for (ProjectEntity p : ownedProjects) {
            projectsById.put(p.getId(), p);
            projectIds.add(p.getId());
        }

        List<ClientReviewEntity> reviews = reviewRepository.findByProjectIdInOrderByCreatedAtDesc(projectIds);
        List<ClientReviewSummaryDto> summaries = new ArrayList<>();
        int active = 0;
        int approved = 0;
        int changesRequested = 0;
        int rejected = 0;
        int pending = 0;
        int comments = 0;
        int answers = 0;

        for (ClientReviewEntity r : reviews) {
            ProjectEntity p = projectsById.get(r.getProjectId());
            ProjectVersionEntity v = versionRepository.findById(r.getProjectVersionId()).orElse(null);
            if (p == null || v == null) {
                continue;
            }
            ClientReviewSummaryDto dto = toSummary(r, p, v);
            summaries.add(dto);
            if (dto.active()) {
                active++;
            }
            approved += dto.approvedCount();
            changesRequested += dto.changesRequestedCount();
            rejected += dto.rejectedCount();
            pending += dto.pendingCount();
            comments += dto.commentCount();
            answers += dto.answeredQuestionsCount();
        }

        return new DeveloperReviewDashboardResponse(
            summaries.size(),
            active,
            approved,
            changesRequested,
            rejected,
            pending,
            comments,
            answers,
            summaries
        );
    }

    public List<ClientReviewSummaryDto> listReviewsForProject(UUID ownerUserId, UUID projectId) {
        ProjectEntity project = workspaceService.requireOwnedProject(ownerUserId, projectId);
        List<ClientReviewEntity> reviews = reviewRepository.findByProjectIdOrderByCreatedAtDesc(project.getId());
        List<ClientReviewSummaryDto> result = new ArrayList<>();
        for (ClientReviewEntity review : reviews) {
            ProjectVersionEntity version = versionRepository.findById(review.getProjectVersionId()).orElse(null);
            if (version != null) {
                result.add(toSummary(review, project, version));
            }
        }
        return result;
    }

    public DeveloperReviewDetailResponse getDeveloperReviewDetail(UUID ownerUserId, UUID reviewId) {
        ClientReviewEntity review = requireOwnedReview(ownerUserId, reviewId);
        ProjectEntity project = projectRepository.findById(review.getProjectId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project not found."));
        ProjectVersionEntity version = versionRepository.findById(review.getProjectVersionId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project version not found."));
        PublicReviewSnapshotResponse snapshot = buildSnapshot(review, project, version);
        return new DeveloperReviewDetailResponse(
            toSummary(review, project, version),
            snapshot.requirements(),
            snapshot.clarificationQuestions(),
            snapshot.comments()
        );
    }

    public ClientReviewSummaryDto revokeReview(UUID ownerUserId, UUID reviewId) {
        ClientReviewEntity review = requireOwnedReview(ownerUserId, reviewId);
        review.setRevokedAt(Instant.now());
        review = reviewRepository.save(review);
        ProjectEntity project = projectRepository.findById(review.getProjectId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project not found."));
        ProjectVersionEntity version = versionRepository.findById(review.getProjectVersionId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project version not found."));
        return toSummary(review, project, version);
    }

    public synchronized ReviewCommentDto addDeveloperComment(
        UUID ownerUserId,
        String developerName,
        UUID reviewId,
        ReviewCommentRequest request
    ) {
        ClientReviewEntity review = requireOwnedReview(ownerUserId, reviewId);
        ProjectVersionEntity version = versionRepository.findById(review.getProjectVersionId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project version not found."));
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());
        validateCommentTargets(payload, request.requirementKey(), request.questionId());

        String normalizedAuthor = developerName != null && !developerName.isBlank() ? developerName.trim() : "Developer";
        String normalizedBody = request.body().trim();
        ReviewCommentEntity recentDup = findRecentDuplicateComment(
            review.getId(), "DEVELOPER", normalizedAuthor, normalizedBody
        );
        if (recentDup != null) {
            return toCommentDto(recentDup);
        }

        ReviewCommentEntity comment = new ReviewCommentEntity();
        comment.setClientReviewId(review.getId());
        comment.setProjectVersionId(version.getId());
        comment.setRequirementKey(trimOrNull(request.requirementKey()));
        comment.setQuestionId(trimOrNull(request.questionId()));
        comment.setAuthorType("DEVELOPER");
        comment.setAuthorName(normalizedAuthor);
        comment.setBody(normalizedBody);
        comment = commentRepository.save(comment);
        return toCommentDto(comment);
    }

    public PublicReviewSnapshotResponse getPublicReview(String rawToken) {
        ClientReviewEntity review = requireActiveReviewByToken(rawToken);
        review.setLastAccessedAt(Instant.now());
        review = reviewRepository.save(review);
        ProjectEntity project = projectRepository.findById(review.getProjectId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Review workspace not found."));
        ProjectVersionEntity version = versionRepository.findById(review.getProjectVersionId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Review version not found."));
        return buildSnapshot(review, project, version);
    }

    public synchronized PublicReviewSnapshotResponse submitRequirementDecision(String rawToken, RequirementDecisionRequest request) {
        ClientReviewEntity review = requireActiveReviewByToken(rawToken);
        if (!review.isAllowRequirementDecisions()) {
            throw new AiAnalysisException(HttpStatus.FORBIDDEN, "Requirement approvals are disabled for this review link.");
        }
        String normalizedStatus = request.status().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_APPROVAL_STATUSES.contains(normalizedStatus)) {
            throw new AiAnalysisException(
                HttpStatus.BAD_REQUEST,
                "Unsupported status. Allowed values: PENDING_REVIEW, APPROVED, CHANGES_REQUESTED, REJECTED."
            );
        }

        ProjectEntity project = projectRepository.findById(review.getProjectId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project not found."));
        ProjectVersionEntity version = versionRepository.findById(review.getProjectVersionId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project version not found."));
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());

        RequirementStateItem targetRequirement = findRequirementByKey(payload, request.requirementKey());
        if (targetRequirement == null) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Requirement key was not found on this project version.");
        }

        RequirementApprovalEntity approval = approvalRepository
            .findByClientReviewIdAndRequirementKey(review.getId(), request.requirementKey().trim())
            .orElseGet(RequirementApprovalEntity::new);
        approval.setClientReviewId(review.getId());
        approval.setProjectVersionId(version.getId());
        approval.setRequirementKey(request.requirementKey().trim());
        approval.setRequirementText(targetRequirement.requirement());
        approval.setStatus(normalizedStatus);
        approval.setDecisionNote(trimOrNull(request.decisionNote()));
        approval.setActorName(request.actorName().trim());
        approval.setDecidedAt(Instant.now());
        approvalRepository.save(approval);

        return buildSnapshot(review, project, version);
    }

    public synchronized PublicReviewSnapshotResponse submitQuestionAnswer(String rawToken, QuestionAnswerRequest request) {
        ClientReviewEntity review = requireActiveReviewByToken(rawToken);
        if (!review.isAllowQuestionAnswers()) {
            throw new AiAnalysisException(HttpStatus.FORBIDDEN, "Clarification responses are disabled for this review link.");
        }
        ProjectEntity project = projectRepository.findById(review.getProjectId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project not found."));
        ProjectVersionEntity version = versionRepository.findById(review.getProjectVersionId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project version not found."));
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());

        PrioritisedQuestion targetQuestion = payload.clarificationQuestions() == null
            ? null
            : payload.clarificationQuestions().stream()
                .filter(q -> q.id() != null && q.id().equals(request.questionId().trim()))
                .findFirst()
                .orElse(null);
        if (targetQuestion == null) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Question ID was not found on this project version.");
        }

        // Stored strictly in clarification_responses without modifying original client quotes or raw request text
        ClarificationResponseEntity answer = answerRepository
            .findByClientReviewIdAndQuestionId(review.getId(), request.questionId().trim())
            .orElseGet(ClarificationResponseEntity::new);
        answer.setClientReviewId(review.getId());
        answer.setProjectVersionId(version.getId());
        answer.setQuestionId(targetQuestion.id());
        answer.setQuestionText(targetQuestion.question());
        answer.setAnswerText(request.answerText().trim());
        answer.setResponderName(request.responderName().trim());
        answerRepository.save(answer);

        return buildSnapshot(review, project, version);
    }

    public synchronized PublicReviewSnapshotResponse submitClientComment(String rawToken, ReviewCommentRequest request) {
        ClientReviewEntity review = requireActiveReviewByToken(rawToken);
        if (!review.isAllowComments()) {
            throw new AiAnalysisException(HttpStatus.FORBIDDEN, "Comments are disabled for this review link.");
        }
        if (request.authorName() == null || request.authorName().isBlank()) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Author name is required for client comments.");
        }
        ProjectEntity project = projectRepository.findById(review.getProjectId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project not found."));
        ProjectVersionEntity version = versionRepository.findById(review.getProjectVersionId())
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project version not found."));
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());
        validateCommentTargets(payload, request.requirementKey(), request.questionId());

        String normalizedAuthor = request.authorName().trim();
        String normalizedBody = request.body().trim();
        if (findRecentDuplicateComment(review.getId(), "CLIENT", normalizedAuthor, normalizedBody) != null) {
            return buildSnapshot(review, project, version);
        }

        ReviewCommentEntity comment = new ReviewCommentEntity();
        comment.setClientReviewId(review.getId());
        comment.setProjectVersionId(version.getId());
        comment.setRequirementKey(trimOrNull(request.requirementKey()));
        comment.setQuestionId(trimOrNull(request.questionId()));
        comment.setAuthorType("CLIENT");
        comment.setAuthorName(normalizedAuthor);
        comment.setBody(normalizedBody);
        commentRepository.save(comment);

        return buildSnapshot(review, project, version);
    }

    private ReviewCommentEntity findRecentDuplicateComment(
        UUID reviewId,
        String authorType,
        String authorName,
        String body
    ) {
        Instant cutoff = Instant.now().minusSeconds(5);
        List<ReviewCommentEntity> existing = commentRepository.findByClientReviewIdOrderByCreatedAtAsc(reviewId);
        for (int i = existing.size() - 1; i >= 0; i--) {
            ReviewCommentEntity item = existing.get(i);
            if (item.getCreatedAt() != null && item.getCreatedAt().isBefore(cutoff)) {
                break;
            }
            if (authorType.equals(item.getAuthorType())
                && authorName.equals(item.getAuthorName())
                && body.equals(item.getBody())) {
                return item;
            }
        }
        return null;
    }

    public static String requirementKeyAt(int index) {
        return "req-" + index;
    }

    private ClientReviewEntity requireOwnedReview(UUID ownerUserId, UUID reviewId) {
        ClientReviewEntity review = reviewRepository.findById(reviewId)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Client review was not found."));
        workspaceService.requireOwnedProject(ownerUserId, review.getProjectId());
        return review;
    }

    private ClientReviewEntity requireActiveReviewByToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new AiAnalysisException(HttpStatus.NOT_FOUND, "Client review link is invalid.");
        }
        String hash = serializationService.sha256Hex(rawToken.trim());
        ClientReviewEntity review = reviewRepository.findByTokenHash(hash)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Client review link was not found or is invalid."));
        if (review.getRevokedAt() != null) {
            throw new AiAnalysisException(HttpStatus.GONE, "This client review link has been revoked by the developer.");
        }
        if (review.getExpiresAt() != null && review.getExpiresAt().isBefore(Instant.now())) {
            throw new AiAnalysisException(HttpStatus.GONE, "This client review link has expired.");
        }
        return review;
    }

    private PublicReviewSnapshotResponse buildSnapshot(
        ClientReviewEntity review,
        ProjectEntity project,
        ProjectVersionEntity version
    ) {
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());
        List<RequirementApprovalEntity> approvals = approvalRepository.findByClientReviewIdOrderByDecidedAtAsc(review.getId());
        Map<String, RequirementApprovalEntity> approvalsByKey = new LinkedHashMap<>();
        for (RequirementApprovalEntity app : approvals) {
            approvalsByKey.put(app.getRequirementKey(), app);
        }

        List<ReviewRequirementItem> requirementItems = new ArrayList<>();
        if (payload.requirements() != null) {
            for (int i = 0; i < payload.requirements().size(); i++) {
                RequirementStateItem item = payload.requirements().get(i);
                String key = requirementKeyAt(i);
                RequirementApprovalEntity app = approvalsByKey.get(key);
                requirementItems.add(new ReviewRequirementItem(
                    key,
                    item.requirement(),
                    item.classification() != null ? item.classification().name() : "UNCLEAR",
                    item.sourceEvidence() != null ? item.sourceEvidence().sourceQuote() : null,
                    item.sourceEvidence() != null && item.sourceEvidence().verificationStatus() != null
                        ? item.sourceEvidence().verificationStatus().name()
                        : "NOT_APPLICABLE",
                    review.isShowInternalNotes() ? item.reason() : null,
                    app != null ? app.getStatus() : "PENDING_REVIEW",
                    app != null ? app.getDecisionNote() : null,
                    app != null ? app.getActorName() : null,
                    app != null ? app.getDecidedAt() : null
                ));
            }
        }

        List<ClarificationResponseEntity> answers = answerRepository.findByClientReviewIdOrderByRespondedAtAsc(review.getId());
        Map<String, ClarificationResponseEntity> answersByQ = new LinkedHashMap<>();
        for (ClarificationResponseEntity ans : answers) {
            answersByQ.put(ans.getQuestionId(), ans);
        }

        List<ReviewQuestionItem> questionItems = new ArrayList<>();
        if (payload.clarificationQuestions() != null) {
            for (PrioritisedQuestion q : payload.clarificationQuestions()) {
                ClarificationResponseEntity ans = answersByQ.get(q.id());
                questionItems.add(new ReviewQuestionItem(
                    q.id(),
                    q.question(),
                    q.priority() != null ? q.priority().name() : "MEDIUM",
                    q.whyItMatters(),
                    q.relatedRequirement(),
                    ans != null ? ans.getAnswerText() : null,
                    ans != null ? ans.getResponderName() : null,
                    ans != null ? ans.getUpdatedAt() : null
                ));
            }
        }

        List<ReviewDeliverableSummary> deliverables = new ArrayList<>();
        if (payload.deliverablesChecklist() != null) {
            for (DeliverableItem d : payload.deliverablesChecklist()) {
                deliverables.add(new ReviewDeliverableSummary(
                    d.id(),
                    d.title(),
                    d.description(),
                    d.status(),
                    d.completed()
                ));
            }
        }

        List<ReviewCommentDto> comments = commentRepository
            .findByClientReviewIdOrderByCreatedAtAsc(review.getId())
            .stream()
            .map(this::toCommentDto)
            .toList();

        EditableBrief brief = payload.brief();
        return new PublicReviewSnapshotResponse(
            review.getId(),
            project.getTitle(),
            project.getClientName(),
            payload.resolvedProjectType(),
            version.getVersionNumber(),
            review.getLabel(),
            isActive(review),
            review.isAllowComments(),
            review.isAllowRequirementDecisions(),
            review.isAllowQuestionAnswers(),
            review.getExpiresAt(),
            brief != null ? brief.projectOverview() : payload.executiveSummary(),
            brief != null ? brief.projectObjective() : "To be confirmed.",
            brief != null ? brief.targetUsers() : "To be confirmed.",
            brief != null ? brief.timelineAndMilestones() : "To be confirmed.",
            brief != null ? brief.acceptanceCriteria() : "To be confirmed.",
            requirementItems,
            questionItems,
            deliverables,
            comments
        );
    }

    private ClientReviewSummaryDto toSummary(
        ClientReviewEntity review,
        ProjectEntity project,
        ProjectVersionEntity version
    ) {
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());
        int totalReqs = payload.requirements() != null ? payload.requirements().size() : 0;
        List<RequirementApprovalEntity> approvals = approvalRepository.findByClientReviewIdOrderByDecidedAtAsc(review.getId());
        int approved = 0;
        int changesReq = 0;
        int rejected = 0;
        for (RequirementApprovalEntity app : approvals) {
            switch (app.getStatus()) {
                case "APPROVED" -> approved++;
                case "CHANGES_REQUESTED" -> changesReq++;
                case "REJECTED" -> rejected++;
                default -> {
                }
            }
        }
        int pending = Math.max(0, totalReqs - (approved + changesReq + rejected));
        int commentCount = commentRepository.findByClientReviewIdOrderByCreatedAtAsc(review.getId()).size();
        int answerCount = answerRepository.findByClientReviewIdOrderByRespondedAtAsc(review.getId()).size();

        return new ClientReviewSummaryDto(
            review.getId(),
            project.getId(),
            project.getTitle(),
            version.getId(),
            version.getVersionNumber(),
            review.getLabel(),
            review.isAllowComments(),
            review.isAllowRequirementDecisions(),
            review.isAllowQuestionAnswers(),
            review.isShowInternalNotes(),
            review.getExpiresAt(),
            review.getRevokedAt(),
            review.getCreatedAt(),
            review.getLastAccessedAt(),
            isActive(review),
            approved,
            changesReq,
            rejected,
            pending,
            commentCount,
            answerCount
        );
    }

    private boolean isActive(ClientReviewEntity review) {
        return review.getRevokedAt() == null
            && (review.getExpiresAt() == null || review.getExpiresAt().isAfter(Instant.now()));
    }

    private RequirementStateItem findRequirementByKey(ProjectVersionPayload payload, String key) {
        if (payload.requirements() == null || key == null) {
            return null;
        }
        for (int i = 0; i < payload.requirements().size(); i++) {
            if (requirementKeyAt(i).equals(key.trim())) {
                return payload.requirements().get(i);
            }
        }
        return null;
    }

    private void validateCommentTargets(ProjectVersionPayload payload, String reqKey, String questionId) {
        if (reqKey != null && !reqKey.isBlank() && findRequirementByKey(payload, reqKey) == null) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Referenced requirement key does not exist on this version.");
        }
        if (questionId != null && !questionId.isBlank()) {
            boolean found = payload.clarificationQuestions() != null
                && payload.clarificationQuestions().stream().anyMatch(q -> questionId.trim().equals(q.id()));
            if (!found) {
                throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Referenced question ID does not exist on this version.");
            }
        }
    }

    private ReviewCommentDto toCommentDto(ReviewCommentEntity c) {
        return new ReviewCommentDto(
            c.getId(),
            c.getClientReviewId(),
            c.getProjectVersionId(),
            c.getRequirementKey(),
            c.getQuestionId(),
            c.getAuthorType(),
            c.getAuthorName(),
            c.getBody(),
            c.getCreatedAt()
        );
    }

    private String trimOrNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
