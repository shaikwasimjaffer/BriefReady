package com.briefready.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "requirement_approvals")
public class RequirementApprovalEntity {

    @Id
    private UUID id;

    @Column(name = "client_review_id", nullable = false)
    private UUID clientReviewId;

    @Column(name = "project_version_id", nullable = false)
    private UUID projectVersionId;

    @Column(name = "requirement_key", nullable = false, length = 128)
    private String requirementKey;

    @Column(name = "requirement_text", nullable = false, columnDefinition = "TEXT")
    private String requirementText;

    @Column(nullable = false, length = 40)
    private String status = "PENDING_REVIEW";

    @Column(name = "decision_note", columnDefinition = "TEXT")
    private String decisionNote;

    @Column(name = "actor_name", length = 120)
    private String actorName;

    @Column(name = "decided_at", nullable = false)
    private Instant decidedAt;

    @PrePersist
    void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (decidedAt == null) {
            decidedAt = Instant.now();
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getClientReviewId() {
        return clientReviewId;
    }

    public void setClientReviewId(UUID clientReviewId) {
        this.clientReviewId = clientReviewId;
    }

    public UUID getProjectVersionId() {
        return projectVersionId;
    }

    public void setProjectVersionId(UUID projectVersionId) {
        this.projectVersionId = projectVersionId;
    }

    public String getRequirementKey() {
        return requirementKey;
    }

    public void setRequirementKey(String requirementKey) {
        this.requirementKey = requirementKey;
    }

    public String getRequirementText() {
        return requirementText;
    }

    public void setRequirementText(String requirementText) {
        this.requirementText = requirementText;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getDecisionNote() {
        return decisionNote;
    }

    public void setDecisionNote(String decisionNote) {
        this.decisionNote = decisionNote;
    }

    public String getActorName() {
        return actorName;
    }

    public void setActorName(String actorName) {
        this.actorName = actorName;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public void setDecidedAt(Instant decidedAt) {
        this.decidedAt = decidedAt;
    }
}
