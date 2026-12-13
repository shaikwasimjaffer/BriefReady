package com.briefready.backend.entity;

import java.time.Instant;
import java.util.UUID;

public class ProjectVersionEntity {

    private UUID id;

    private UUID projectId;

    private int versionNumber;

    private String rawClientRequest;

    private String projectType;

    private String resolvedProjectType;

    private String analysisPayloadJson;

    private String contentHash;

    private String changeSummary;

    private UUID createdByUserId;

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

    public int getVersionNumber() {
        return versionNumber;
    }

    public void setVersionNumber(int versionNumber) {
        this.versionNumber = versionNumber;
    }

    public String getRawClientRequest() {
        return rawClientRequest;
    }

    public void setRawClientRequest(String rawClientRequest) {
        this.rawClientRequest = rawClientRequest;
    }

    public String getProjectType() {
        return projectType;
    }

    public void setProjectType(String projectType) {
        this.projectType = projectType;
    }

    public String getResolvedProjectType() {
        return resolvedProjectType;
    }

    public void setResolvedProjectType(String resolvedProjectType) {
        this.resolvedProjectType = resolvedProjectType;
    }

    public String getAnalysisPayloadJson() {
        return analysisPayloadJson;
    }

    public void setAnalysisPayloadJson(String analysisPayloadJson) {
        this.analysisPayloadJson = analysisPayloadJson;
    }

    public String getContentHash() {
        return contentHash;
    }

    public void setContentHash(String contentHash) {
        this.contentHash = contentHash;
    }

    public String getChangeSummary() {
        return changeSummary;
    }

    public void setChangeSummary(String changeSummary) {
        this.changeSummary = changeSummary;
    }

    public UUID getCreatedByUserId() {
        return createdByUserId;
    }

    public void setCreatedByUserId(UUID createdByUserId) {
        this.createdByUserId = createdByUserId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
