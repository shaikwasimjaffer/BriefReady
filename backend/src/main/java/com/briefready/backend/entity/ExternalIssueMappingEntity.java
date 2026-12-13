package com.briefready.backend.entity;

import java.time.Instant;
import java.util.UUID;

public class ExternalIssueMappingEntity {

    private UUID id;

    private UUID projectId;

    private UUID projectVersionId;

    private UUID integrationConnectionId;

    private String provider;

    private String requirementKey;

    private String externalProjectOrTeamKey;

    private String externalIssueId;

    private String externalIssueKey;

    private String externalIssueUrl;

    private Instant createdAt;

    public void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getProjectId() {
        return projectId;
    }

    public void setProjectId(UUID projectId) {
        this.projectId = projectId;
    }

    public UUID getProjectVersionId() {
        return projectVersionId;
    }

    public void setProjectVersionId(UUID projectVersionId) {
        this.projectVersionId = projectVersionId;
    }

    public UUID getIntegrationConnectionId() {
        return integrationConnectionId;
    }

    public void setIntegrationConnectionId(UUID integrationConnectionId) {
        this.integrationConnectionId = integrationConnectionId;
    }

    public String getProvider() {
        return provider;
    }

    public void setProvider(String provider) {
        this.provider = provider;
    }

    public String getRequirementKey() {
        return requirementKey;
    }

    public void setRequirementKey(String requirementKey) {
        this.requirementKey = requirementKey;
    }

    public String getExternalProjectOrTeamKey() {
        return externalProjectOrTeamKey;
    }

    public void setExternalProjectOrTeamKey(String externalProjectOrTeamKey) {
        this.externalProjectOrTeamKey = externalProjectOrTeamKey;
    }

    public String getExternalIssueId() {
        return externalIssueId;
    }

    public void setExternalIssueId(String externalIssueId) {
        this.externalIssueId = externalIssueId;
    }

    public String getExternalIssueKey() {
        return externalIssueKey;
    }

    public void setExternalIssueKey(String externalIssueKey) {
        this.externalIssueKey = externalIssueKey;
    }

    public String getExternalIssueUrl() {
        return externalIssueUrl;
    }

    public void setExternalIssueUrl(String externalIssueUrl) {
        this.externalIssueUrl = externalIssueUrl;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
