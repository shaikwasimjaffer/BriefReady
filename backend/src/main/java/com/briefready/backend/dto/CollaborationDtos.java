package com.briefready.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class CollaborationDtos {

    private CollaborationDtos() {
    }

    public record CreateClientReviewRequest(
        Integer projectVersionNumber,
        @Size(max = 120, message = "Review label must not exceed 120 characters.")
        String label,
        @Min(value = 1, message = "Expiration must be at least 1 day.")
        @Max(value = 365, message = "Expiration must not exceed 365 days.")
        Integer expiresInDays,
        boolean allowComments,
        boolean allowRequirementDecisions,
        boolean allowQuestionAnswers,
        boolean showInternalNotes
    ) {
    }

    public record ClientReviewSummaryDto(
        UUID id,
        UUID projectId,
        String projectTitle,
        UUID projectVersionId,
        int versionNumber,
        String label,
        boolean allowComments,
        boolean allowRequirementDecisions,
        boolean allowQuestionAnswers,
        boolean showInternalNotes,
        Instant expiresAt,
        Instant revokedAt,
        Instant createdAt,
        Instant lastAccessedAt,
        boolean active,
        int approvedCount,
        int changesRequestedCount,
        int rejectedCount,
        int pendingCount,
        int commentCount,
        int answeredQuestionsCount
    ) {
    }

    public record CreatedClientReviewResponse(
        ClientReviewSummaryDto review,
        String shareToken,
        String sharePath
    ) {
    }

    public record ReviewRequirementItem(
        String requirementKey,
        String requirement,
        String classification,
        String sourceQuote,
        String verificationStatus,
        String reason,
        String approvalStatus,
        String decisionNote,
        String actorName,
        Instant decidedAt
    ) {
    }

    public record ReviewQuestionItem(
        String questionId,
        String question,
        String priority,
        String whyItMatters,
        String relatedRequirement,
        String answerText,
        String responderName,
        Instant respondedAt
    ) {
    }

    public record ReviewCommentDto(
        UUID id,
        UUID clientReviewId,
        UUID projectVersionId,
        String requirementKey,
        String questionId,
        String authorType,
        String authorName,
        String body,
        Instant createdAt
    ) {
    }

    public record ReviewDeliverableSummary(
        String id,
        String title,
        String description,
        String status,
        boolean completed
    ) {
    }

    public record PublicReviewSnapshotResponse(
        UUID reviewId,
        String projectTitle,
        String clientName,
        String resolvedProjectType,
        int versionNumber,
        String label,
        boolean active,
        boolean allowComments,
        boolean allowRequirementDecisions,
        boolean allowQuestionAnswers,
        Instant expiresAt,
        String projectOverview,
        String projectObjective,
        String targetUsers,
        String timelineAndMilestones,
        String acceptanceCriteria,
        List<ReviewRequirementItem> requirements,
        List<ReviewQuestionItem> clarificationQuestions,
        List<ReviewDeliverableSummary> deliverables,
        List<ReviewCommentDto> comments
    ) {
    }

    public record RequirementDecisionRequest(
        @NotBlank(message = "Requirement key is required.")
        @Size(max = 128)
        String requirementKey,
        @NotBlank(message = "Approval status is required.")
        String status,
        @Size(max = 2000, message = "Decision note must not exceed 2000 characters.")
        String decisionNote,
        @NotBlank(message = "Reviewer name is required.")
        @Size(max = 120, message = "Reviewer name must not exceed 120 characters.")
        String actorName
    ) {
    }

    public record QuestionAnswerRequest(
        @NotBlank(message = "Question ID is required.")
        @Size(max = 64)
        String questionId,
        @NotBlank(message = "Answer text is required.")
        @Size(max = 4000, message = "Answer must not exceed 4000 characters.")
        String answerText,
        @NotBlank(message = "Responder name is required.")
        @Size(max = 120, message = "Responder name must not exceed 120 characters.")
        String responderName
    ) {
    }

    public record ReviewCommentRequest(
        @Size(max = 128)
        String requirementKey,
        @Size(max = 64)
        String questionId,
        @Size(max = 120, message = "Author name must not exceed 120 characters.")
        String authorName,
        @NotBlank(message = "Comment body is required.")
        @Size(max = 2000, message = "Comment must not exceed 2000 characters.")
        String body
    ) {
    }

    public record DeveloperReviewDetailResponse(
        ClientReviewSummaryDto summary,
        List<ReviewRequirementItem> requirements,
        List<ReviewQuestionItem> questions,
        List<ReviewCommentDto> comments
    ) {
    }

    public record DeveloperReviewDashboardResponse(
        int totalReviews,
        int activeReviews,
        int approvedCount,
        int changesRequestedCount,
        int rejectedCount,
        int pendingCount,
        int totalComments,
        int totalQuestionAnswers,
        List<ClientReviewSummaryDto> reviews
    ) {
    }
}
