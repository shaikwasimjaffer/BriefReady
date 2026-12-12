package com.briefready.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class IntegrationDtos {

    private IntegrationDtos() {
    }

    public enum IntegrationProvider {
        JIRA,
        LINEAR
    }

    public record CreateIntegrationRequest(
        @NotNull(message = "Provider is required (JIRA or LINEAR).")
        IntegrationProvider provider,
        @NotBlank(message = "Display name is required.")
        @Size(max = 120)
        String displayName,
        @Size(max = 255)
        String siteUrl,
        @Size(max = 255)
        String accountEmail,
        @NotBlank(message = "API token is required.")
        @Size(max = 1024)
        String apiToken
    ) {
    }

    public record IntegrationConnectionDto(
        UUID id,
        IntegrationProvider provider,
        String displayName,
        String siteUrl,
        String accountEmail,
        String secretHint,
        Instant createdAt,
        Instant updatedAt
    ) {
    }

    public record IntegrationTargetDto(
        String id,
        String key,
        String name
    ) {
    }

    public record ConnectionTestResponse(
        boolean ok,
        IntegrationProvider provider,
        String accountIdentity,
        int targetCount,
        String message
    ) {
    }

    public record ExportIssuesRequest(
        @NotNull(message = "Integration connection ID is required.")
        UUID connectionId,
        @NotBlank(message = "Target Jira project key or Linear team ID is required.")
        @Size(max = 80)
        String targetKey,
        Integer projectVersionNumber,
        @NotEmpty(message = "Select at least one confirmed requirement to export.")
        List<String> requirementKeys,
        @Size(max = 60)
        String issueType
    ) {
    }

    public record ExportIssueResultItem(
        String requirementKey,
        String requirementTitle,
        String status,
        String externalIssueKey,
        String externalIssueUrl,
        String message
    ) {
    }

    public record ExternalIssueMappingDto(
        UUID id,
        UUID projectId,
        UUID projectVersionId,
        UUID integrationConnectionId,
        IntegrationProvider provider,
        String requirementKey,
        String externalProjectOrTeamKey,
        String externalIssueId,
        String externalIssueKey,
        String externalIssueUrl,
        Instant createdAt
    ) {
    }

    public record ExportIssuesResponse(
        UUID projectId,
        int versionNumber,
        IntegrationProvider provider,
        String targetKey,
        int createdCount,
        int skippedAlreadyExportedCount,
        int skippedInvalidCount,
        int failedCount,
        List<ExportIssueResultItem> results,
        List<ExternalIssueMappingDto> mappings
    ) {
    }
}
