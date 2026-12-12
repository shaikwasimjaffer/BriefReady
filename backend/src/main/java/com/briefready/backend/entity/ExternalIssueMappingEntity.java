package com.briefready.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "external_issue_mappings")
public class ExternalIssueMappingEntity {

    @Id
    private UUID id;

    @Column(name = "project_id", nullable = false)
    private UUID projectId;

    @Column(name = "project_version_id", nullable = false)
    private UUID projectVersionId;

    @Column(name = "integration_connection_id", nullable = false)
    private UUID integrationConnectionId;

    @Column(nullable = false, length = 20)
    private String provider;

    @Column(name = "requirement_key", nullable = false, length = 128)
    private String requirementKey;

    @Column(name = "external_project_or_team_key", nullable = false, length = 80)
    private String externalProjectOrTeamKey;

    @Column(name = "external_issue_id", nullable = false, length = 120)
    private String externalIssueId;

    @Column(name = "external_issue_key", nullable = false, length = 80)
    private String externalIssueKey;

    @Column(name = "external_issue_url", length = 500)
    private String externalIssueUrl;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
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
