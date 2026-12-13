package com.briefready.backend.repository;

import com.briefready.backend.entity.ClarificationResponseEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class ClarificationResponseRepository {

    private final InMemoryBriefReadyStore store;

    public ClarificationResponseRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public ClarificationResponseEntity save(ClarificationResponseEntity answer) {
        return store.saveAnswer(answer);
    }

    public List<ClarificationResponseEntity> findByClientReviewIdOrderByRespondedAtAsc(UUID clientReviewId) {
        return store.findAnswersByReviewOrderByRespondedAsc(clientReviewId);
    }

    public List<ClarificationResponseEntity> findByProjectVersionId(UUID projectVersionId) {
        return store.findAnswersByVersion(projectVersionId);
    }

    public Optional<ClarificationResponseEntity> findByClientReviewIdAndQuestionId(UUID clientReviewId, String questionId) {
        return store.findAnswerByReviewAndQuestion(clientReviewId, questionId);
    }
}
