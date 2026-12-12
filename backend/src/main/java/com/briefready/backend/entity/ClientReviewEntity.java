package com.briefready.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "client_reviews")
public class ClientReviewEntity {

    @Id
    private UUID id;

    @Column(name = "project_id", nullable = false)
    private UUID projectId;

    @Column(name = "project_version_id", nullable = false)
    private UUID projectVersionId;

    @Column(name = "token_hash", nullable = false, unique = true, length = 64)
    private String tokenHash;

    @Column(length = 120)
    private String label;

    @Column(name = "allow_comments", nullable = false)
    private boolean allowComments = true;

    @Column(name = "allow_requirement_decisions", nullable = false)
    private boolean allowRequirementDecisions = true;

    @Column(name = "allow_question_answers", nullable = false)
    private boolean allowQuestionAnswers = true;

    @Column(name = "show_internal_notes", nullable = false)
    private boolean showInternalNotes = false;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "last_accessed_at")
    private Instant lastAccessedAt;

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
