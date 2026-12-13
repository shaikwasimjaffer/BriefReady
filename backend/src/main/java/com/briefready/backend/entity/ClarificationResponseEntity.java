package com.briefready.backend.entity;

import java.time.Instant;
import java.util.UUID;

public class ClarificationResponseEntity {

    private UUID id;

    private UUID clientReviewId;

    private UUID projectVersionId;

    private String questionId;

    private String questionText;

    private String answerText;

    private String responderName;

    private Instant respondedAt;

    private Instant updatedAt;

    public void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        Instant now = Instant.now();
        if (respondedAt == null) {
            respondedAt = now;
        }
        updatedAt = now;
    }

    public void onUpdate() {
        updatedAt = Instant.now();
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

    public String getQuestionId() {
        return questionId;
    }

    public void setQuestionId(String questionId) {
        this.questionId = questionId;
    }

    public String getQuestionText() {
        return questionText;
    }

    public void setQuestionText(String questionText) {
        this.questionText = questionText;
    }

    public String getAnswerText() {
        return answerText;
    }

    public void setAnswerText(String answerText) {
        this.answerText = answerText;
    }

    public String getResponderName() {
        return responderName;
    }

    public void setResponderName(String responderName) {
        this.responderName = responderName;
    }

    public Instant getRespondedAt() {
        return respondedAt;
    }

    public void setRespondedAt(Instant respondedAt) {
        this.respondedAt = respondedAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
