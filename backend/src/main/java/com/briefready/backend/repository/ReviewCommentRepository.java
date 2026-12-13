package com.briefready.backend.repository;

import com.briefready.backend.entity.ReviewCommentEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class ReviewCommentRepository {

    private final InMemoryBriefReadyStore store;

    public ReviewCommentRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public ReviewCommentEntity save(ReviewCommentEntity comment) {
        return store.saveComment(comment);
    }

    public List<ReviewCommentEntity> findByClientReviewIdOrderByCreatedAtAsc(UUID clientReviewId) {
        return store.findCommentsByReviewOrderByCreatedAsc(clientReviewId);
    }

    public List<ReviewCommentEntity> findByProjectVersionIdOrderByCreatedAtAsc(UUID projectVersionId) {
        return store.findCommentsByVersionOrderByCreatedAsc(projectVersionId);
    }
}
