package com.briefready.backend.entity;

import java.time.Instant;
import java.util.UUID;

public class ClientReviewEntity {

    private UUID id;

    private UUID projectId;

    private UUID projectVersionId;

    private String tokenHash;

    private String label;

    private boolean allowComments = true;

    private boolean allowRequirementDecisions = true;

    private boolean allowQuestionAnswers = true;

    private boolean showInternalNotes = false;

    private Instant expiresAt;

    private Instant revokedAt;

    private Instant createdAt;

    private Instant lastAccessedAt;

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

    public String getTokenHash() {
        return tokenHash;
    }

    public void setTokenHash(String tokenHash) {
        this.tokenHash = tokenHash;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public boolean isAllowComments() {
        return allowComments;
    }

    public void setAllowComments(boolean allowComments) {
        this.allowComments = allowComments;
    }

    public boolean isAllowRequirementDecisions() {
        return allowRequirementDecisions;
    }

    public void setAllowRequirementDecisions(boolean allowRequirementDecisions) {
        this.allowRequirementDecisions = allowRequirementDecisions;
    }

    public boolean isAllowQuestionAnswers() {
        return allowQuestionAnswers;
    }

    public void setAllowQuestionAnswers(boolean allowQuestionAnswers) {
        this.allowQuestionAnswers = allowQuestionAnswers;
    }

    public boolean isShowInternalNotes() {
        return showInternalNotes;
    }

    public void setShowInternalNotes(boolean showInternalNotes) {
        this.showInternalNotes = showInternalNotes;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(Instant expiresAt) {
        this.expiresAt = expiresAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public void setRevokedAt(Instant revokedAt) {
        this.revokedAt = revokedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getLastAccessedAt() {
        return lastAccessedAt;
    }

    public void setLastAccessedAt(Instant lastAccessedAt) {
        this.lastAccessedAt = lastAccessedAt;
    }
}
