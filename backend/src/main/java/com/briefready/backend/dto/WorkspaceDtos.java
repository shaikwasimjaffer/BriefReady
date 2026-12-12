package com.briefready.backend.dto;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.VagueExpressionItem;
import com.briefready.backend.domain.VerifiedRequirement;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class WorkspaceDtos {

    private WorkspaceDtos() {
    }

    public record RequirementStateItem(
        String requirement,
        com.briefready.backend.domain.RequirementClassification classification,
        com.briefready.backend.domain.SourceEvidence sourceEvidence,
        String reason,
        com.briefready.backend.domain.SemanticCategory semanticCategory,
        boolean edited,
        boolean reviewed,
        String originalServerQuote
    ) {
    }

    public record ProjectVersionPayload(
        String originalRequest,
        ProjectType requestedProjectType,
        String resolvedProjectType,
        String projectTypeConfidence,
        String projectTypeRationale,
        String executiveSummary,
        List<RequirementStateItem> requirements,
        RequirementCounts counts,
        List<VagueExpressionItem> vagueExpressions,
        List<MissingChecklistItem> missingInformationChecklist,
        List<PrioritisedQuestion> clarificationQuestions,
        EditableBrief brief,
        List<DeliverableItem> deliverablesChecklist,
        String humanReviewNotice,
        Map<String, Boolean> editedBriefFields,
        Map<String, Boolean> staleBriefFields
    ) {
    }

    public record CreateProjectRequest(
        @NotBlank(message = "Project title is required.")
        @Size(max = 200, message = "Title must not exceed 200 characters.")
        String title,
        @Size(max = 160, message = "Client name must not exceed 160 characters.")
        String clientName,
        @Size(max = 2000, message = "Description must not exceed 2000 characters.")
        String description,
        ProjectType projectType,
        @NotNull(message = "Initial workspace analysis payload is required.")
        @Valid
        ProjectVersionPayload initialPayload,
        @Size(max = 255, message = "Change summary must not exceed 255 characters.")
        String changeSummary
    ) {
    }

    public record UpdateProjectMetaRequest(
        @NotBlank(message = "Project title is required.")
        @Size(max = 200, message = "Title must not exceed 200 characters.")
        String title,
        @Size(max = 160, message = "Client name must not exceed 160 characters.")
        String clientName,
        @Size(max = 2000, message = "Description must not exceed 2000 characters.")
        String description,
        @Size(max = 40, message = "Status must not exceed 40 characters.")
        String status
    ) {
    }

    public record SaveVersionRequest(
        @NotNull(message = "Workspace payload is required.")
        @Valid
        ProjectVersionPayload payload,
        @Size(max = 255, message = "Change summary must not exceed 255 characters.")
        String changeSummary
    ) {
    }

    public record ProjectSummaryDto(
        UUID id,
        String title,
        String clientName,
        String description,
        String status,
        String projectType,
        String resolvedProjectType,
        int currentVersionNumber,
        boolean demoSeed,
        Instant createdAt,
        Instant updatedAt,
        int confirmedCount,
        int unclearCount,
        int missingCount,
        int openReviewCount,
        int approvedCount,
        int changesRequestedCount,
        int rejectedCount,
        int pendingReviewCount
    ) {
    }

    public record ProjectVersionSummaryDto(
        UUID id,
        int versionNumber,
        String projectType,
        String resolvedProjectType,
        String changeSummary,
        String contentHash,
        Instant createdAt
    ) {
    }

    public record ProjectVersionDetailDto(
        UUID id,
        UUID projectId,
        int versionNumber,
        String rawClientRequest,
        String projectType,
        String resolvedProjectType,
        String changeSummary,
        String contentHash,
        Instant createdAt,
        ProjectVersionPayload payload
    ) {
    }

    public record ProjectDetailResponse(
        ProjectSummaryDto project,
        ProjectVersionDetailDto currentVersion,
        List<ProjectVersionSummaryDto> versions,
        boolean duplicateSkipped
    ) {
    }

    public record VersionCompareResponse(
        ProjectVersionSummaryDto leftVersion,
        ProjectVersionSummaryDto rightVersion,
        List<String> addedRequirements,
        List<String> removedRequirements,
        List<String> changedClassifications,
        List<String> changedBriefFields,
        int deliverableCountDelta,
        int questionCountDelta
    ) {
    }
}
